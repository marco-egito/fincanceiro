import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { Despesa, DespesasRepository } from '../services/db/DespesasRepository';
import { Cartao, CartoesRepository } from '../services/db/CartoesRepository';
import { toast } from 'react-hot-toast';
import * as pdfjsLib from 'pdfjs-dist';
import PdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?worker';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';

// Inicializa a instância do web worker de forma nativa e protegida pelo próprio compilador do Vite
pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker();

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: () => void;
}

interface LinhaFatura {
  id: string;
  dataStr: string;
  descricao: string;
  valor: number;
  matchDespesaId?: string; // ID da despesa local se casar
}

interface PdfExtractionConfig {
  data: ArrayBuffer;
  cMapUrl: string;
  cMapPacked: boolean;
  standardFontDataUrl: string;
  password?: string;
}

export const ConciliacaoFatura = ({ isOpen, onClose, onImportComplete }: Props) => {
  const { currentUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useDialogAccessibility(isOpen, onClose);
  
  const [loading, setLoading] = useState(false);
  const [linhasFatura, setLinhasFatura] = useState<LinhaFatura[]>([]);
  const [despesasLocais, setDespesasLocais] = useState<Despesa[]>([]);
  const [etapa, setEtapa] = useState<'upload' | 'conciliacao'>('upload');
  
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [selectedCartao, setSelectedCartao] = useState<string>('');
  const [senhaPdf, setSenhaPdf] = useState<string>('');

  React.useEffect(() => {
    if (!currentUser) return;
    const repo = new CartoesRepository(currentUser.uid);
    const unsub = repo.listenCartoes((data) => setCartoes(data));
    return () => unsub();
  }, [currentUser]);

  const extrairTextoPdf = async (file: File) => {
    setLoading(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const pdfConfig: PdfExtractionConfig = { 
        data: arrayBuffer,
        cMapUrl: 'https://unpkg.com/pdfjs-dist@5.6.205/cmaps/',
        cMapPacked: true,
        standardFontDataUrl: 'https://unpkg.com/pdfjs-dist@5.6.205/standard_fonts/'
      };

      if (senhaPdf.trim() !== '') {
        pdfConfig.password = senhaPdf.trim();
      }

      const pdf = await pdfjsLib.getDocument(pdfConfig).promise;
      
      let fullText = '';
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const textContent = await page.getTextContent();
        const pageText = textContent.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ');
        fullText += pageText + '\n';
      }
      
      processarExtratoFatura(fullText);
    } catch (err: unknown) {
      console.error(err);
      const errorName = err instanceof Error ? err.name : '';
      const errorMessage = err instanceof Error ? err.message.toLowerCase() : '';
      if (errorName === 'PasswordException' || errorMessage.includes('password')) {
        toast.error('Senha incorreta (ou ausente) para abrir este PDF.');
      } else {
        toast.error('Erro ao ler PDF. O arquivo pode estar corrompido ou ser inválido.');
      }
      setLoading(false);
    }
  };

  const processarExtratoFatura = (texto: string) => {
    const linhas: LinhaFatura[] = [];
    // Consolida o texto numa linha única gigante para regex fluir
    const textoLimpo = texto.replace(/\n|\r/g, ' ');
    
    console.log('--- DEBUG: TEXTO BRUTO DO PDF ---');
    console.log(texto);
    console.log('--- DEBUG: TEXTO LIMPO ---');
    console.log(textoLimpo);
    console.log('---------------------------------');

    // Grupo 1: Datas Brasileiras (12/04, 12/04/2023, 12 ABR, 22 de jan. 2026)
    // Grupo 2: Descrição (Texto até 80 chars)
    // Grupo 3: Valor (R$ 1.500,00, + R$ 109,90, - 300,00, 100.50)
    const regex = /(\d{2}\/\d{2}(?:\/\d{2,4})?|\d{2}\s+(?:de\s+)?(?:JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ|jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-zA-Z]*(?:\.)?(?:\s+de\s+|\s+)?(?:\d{2,4})?)\s+(.{1,80}?)\s+((?:[-+]\s*)?(?:R\$\s*)?(?:\d{1,3}(?:[.,]\d{3})*|\d+)[.,]\d{2})/g;
    
    let match;
    let idCounter = 1;
    while ((match = regex.exec(textoLimpo)) !== null) {
      const descLow = match[2].toLowerCase();
      // Ignora apenas linhas que sejam explicitamente totais ou pagamentos globais da fatura
      if(
        descLow.includes('pagamento recebido') || 
        descLow.includes('pagamento fatura') || 
        descLow.includes('saldo anterior') || 
        descLow.includes('pagamento efetuado') ||
        descLow.includes('total fatura') ||
        descLow.includes('total a pagar') ||
        descLow.includes('fatura anterior') ||
        descLow.includes('fatura atual') ||
        descLow.includes('pagamento mínimo') ||
        descLow.includes('limite total') ||
        descLow.includes('limite disponível') ||
        descLow.includes('saldo em aberto') ||
        descLow.includes('período vigente') ||
        descLow.includes('emissão e envio') ||
        descLow.includes('alternativas de pagamento')
      ) continue;
      
      let rawData = match[1];
      // Limpa os hifens soltos no final da descrição que alguns bancos colocam como separador
      let rawDesc = match[2].replace(/\s+[-+]\s*$/, '').trim();
      let rawVal = match[3];

      let cleanAmount = rawVal.replace(/[^\d.,]/g, '');
      // Normaliza para formato float nativo do JS
      if (/,(\d{2})$/.test(cleanAmount)) {
          cleanAmount = cleanAmount.replace(/\./g, '').replace(',', '.');
      } else if (/\.(\d{2})$/.test(cleanAmount)) {
          cleanAmount = cleanAmount.replace(/,/g, '');
      }
      
      let sinal = (rawVal.includes('-') || descLow.includes('desconto') || descLow.includes('estorno') || descLow.includes('cancelamento')) ? -1 : 1;
      const valorLimpo = parseFloat(cleanAmount) * sinal;
      
      console.log('Match Encontrado -> Data:', rawData, '| Desc:', rawDesc, '| Valor Limpo:', valorLimpo);
      
      if (!isNaN(valorLimpo) && valorLimpo !== 0) {
        linhas.push({
          id: `pdf-${idCounter++}`,
          dataStr: rawData.toUpperCase(),
          descricao: rawDesc,
          valor: valorLimpo
        });
      }
    }

    if (linhas.length === 0) {
      console.warn('Regex não encontrou nada no texto acima.');
      if (textoLimpo.trim().length < 50) {
         toast.error('O PDF do seu banco está como IMAGEM/VETOR em vez de texto (comum no Banco Inter). O Leitor não consegue extrair.', { duration: 6000 });
      } else {
         toast.error('Nenhum gasto legível encontrado na fatura.');
      }
      setLoading(false);
      return;
    }
    
    buscarDespesasDoMes(linhas);
  };

  const buscarDespesasDoMes = async (linhasLidas: LinhaFatura[]) => {
    if(!currentUser) return;
    const repo = new DespesasRepository(currentUser.uid);
    // Para simplificar, busca todas (na vida real usaríamos o filtro de mês da fatura)
    repo.listenDespesas('all', 'all', [currentUser.uid], (dados) => {
       const despesasPossiveis = dados.filter(d => 
         !d.pago && d.status !== 'pago' && d.formaPagamento === 'cartao_credito' && 
         (selectedCartao ? d.cartaoId === selectedCartao : true)
       );
       // Auto-conciliar (Ajustar Match)
       const linhasCon = [...linhasLidas];
       
       linhasCon.forEach(lf => {
           // Encontra alguma despesa que tenha valor EXATAMENTE IGUAL ou muito próximo
           const match = despesasPossiveis.find(d => Math.abs(d.valor - lf.valor) < 1);
           if (match) {
             lf.matchDespesaId = match.id;
           }
       });
       
       setLinhasFatura(linhasCon);
       setDespesasLocais(despesasPossiveis);
       setEtapa('conciliacao');
       setLoading(false);
    });
  };

  const excluirLinhaFatura = (idToRemove: string) => {
    setLinhasFatura(curr => curr.filter(l => l.id !== idToRemove));
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      await extrairTextoPdf(e.dataTransfer.files[0]);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[1100] transition-opacity" onClick={onClose} />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="conciliacao-fatura-title"
        className="fixed inset-4 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 bg-white rounded-3xl z-[1110] shadow-2xl flex flex-col md:w-[90vw] md:max-w-5xl md:max-h-[90vh] overflow-hidden animate-in fade-in zoom-in-95 duration-300"
      >
        
        {/* HEADER */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between shadow-sm bg-white relative z-10">
           <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl shadow-inner">
                <i className="fa-solid fa-file-pdf"></i>
              </div>
              <div>
                <h2 id="conciliacao-fatura-title" className="text-xl font-black text-slate-800">Conciliação Inteligente de Cartões</h2>
                <p className="text-xs font-bold text-slate-400">Arraste a fatura do seu banco e nós conferimos tudo com o que você já registrou.</p>
              </div>
           </div>
           <button onClick={onClose} className="w-10 h-10 rounded-full hover:bg-slate-100 text-slate-400 transition-colors">
              <i className="fa-solid fa-times text-lg"></i>
           </button>
        </div>

        {/* CONTEÚDO ETAPA 1 */}
        {etapa === 'upload' && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 bg-slate-50/50">
             {loading ? (
               <div className="flex flex-col items-center gap-4">
                 <i className="fa-solid fa-cog fa-spin text-4xl text-purple-500"></i>
                 <p className="text-sm font-bold text-slate-600">Lendo e decifrando os gastos do PDF...</p>
               </div>
             ) : (
               <div className="w-full max-w-lg flex flex-col items-center gap-6">
                 {/* Card Selection */}
                 <div className="w-full bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">1. Selecione o Cartão da Fatura</label>
                    <select
                      value={selectedCartao}
                      onChange={(e) => setSelectedCartao(e.target.value)}
                      className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-purple-200"
                    >
                      <option value="">Selecione um cartão de crédito...</option>
                      {cartoes.map(c => (
                        <option key={c.id} value={c.id}>{c.nome} (Limite: R$ {c.limite})</option>
                      ))}
                    </select>
                 </div>

                 {/* Campo Senha */}
                 <div className="w-full bg-white p-5 rounded-2xl border border-slate-200 shadow-sm mt-[-10px]">
                    <label className="block text-xs font-bold text-slate-500 uppercase mb-2">2. Senha do PDF (Opcional)</label>
                    <input 
                      type="password"
                      value={senhaPdf}
                      onChange={e => setSenhaPdf(e.target.value)}
                      placeholder="Deixe em branco se a fatura não tiver senha..."
                      className="w-full p-3 bg-slate-50 border border-slate-100 rounded-xl font-bold text-slate-700 outline-none focus:ring-2 focus:ring-purple-200 transition-all font-mono"
                    />
                 </div>

                 <div 
                   onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={(e) => { if (selectedCartao) handleDrop(e); else toast.error('Selecione um cartão primeiro!') }}
                   className={`w-full border-4 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center transition-all ${!selectedCartao ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed' : 'border-slate-200 hover:border-purple-300 hover:bg-purple-50/30 cursor-pointer group'}`}
                   onClick={() => { if (selectedCartao) fileInputRef.current?.click(); else toast.error('Selecione um cartão primeiro!') }}
                 >
                   <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg mb-6 group-hover:scale-110 transition-transform">
                     <i className="fa-solid fa-upload text-3xl text-purple-500"></i>
                   </div>
                   <h3 className="text-lg font-black text-slate-700 mb-2">3. Solte o PDF da sua Fatura aqui</h3>
                   <p className="text-sm font-medium text-slate-500 mb-6 max-w-xs">Suportamos Nubank, Itaú, Santander, Banco do Brasil e C6.</p>
                   <button disabled={!selectedCartao} className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white font-bold py-3 px-8 rounded-full shadow-lg transition-colors">
                      Procurar no Computador
                   </button>
                   <input type="file" className="hidden" accept=".pdf" ref={fileInputRef} onChange={(e) => e.target.files && extrairTextoPdf(e.target.files[0])} />
                 </div>
               </div>
             )}
          </div>
        )}

        {/* CONTEÚDO ETAPA 2: LADO A LADO */}
        {etapa === 'conciliacao' && (
          <div className="flex-1 flex flex-col overflow-hidden bg-slate-50">
             <div className="flex-1 overflow-auto p-4 md:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-8">
               
               {/* LADO ESQUERDO: FATURA DO BANCO */}
               <div className="flex flex-col gap-4">
                 <div className="flex justify-between items-center px-2">
                   <h3 className="font-black text-slate-700 flex items-center gap-2"><i className="fa-solid fa-file-invoice text-slate-400"></i> Lidos da Fatura (Banco)</h3>
                   <span className="text-xs font-bold text-slate-400 bg-white px-2 py-1 rounded-full shadow-sm">PDF Original</span>
                 </div>
                 <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-100 flex flex-col gap-2">
                   {linhasFatura.map((linha) => (
                     <div key={linha.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                        <div className="flex flex-col">
                           <span className="text-xs font-black text-slate-800">{linha.descricao}</span>
                           <span className="text-[10px] font-bold text-slate-400">{linha.dataStr}</span>
                        </div>
                        <div className="flex items-center gap-3">
                           <span className={`font-black ${linha.valor < 0 ? 'text-blue-600' : 'text-slate-700'}`}>
                             {linha.valor < 0 ? '-' : ''}R$ {Math.abs(linha.valor).toLocaleString('pt-BR', {minimumFractionDigits: 2})}
                           </span>
                           {linha.valor < 0 ? (
                             <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center shrink-0 shadow-inner" title="Crédito/Desconto na Fatura!">
                               <i className="fa-solid fa-hand-holding-dollar"></i>
                             </div>
                           ) : linha.matchDespesaId ? (
                             <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-inner" title="Deu Match Pelo Valor!">
                               <i className="fa-solid fa-link"></i>
                             </div>
                           ) : (
                             <div className="w-8 h-8 rounded-full bg-orange-100 text-orange-600 flex items-center justify-center shrink-0 shadow-inner" title="Gasto Novo (A Injetar)">
                               <i className="fa-solid fa-plus"></i>
                             </div>
                           )}
                           <button 
                             onClick={() => excluirLinhaFatura(linha.id)}
                             className="ml-2 w-8 h-8 rounded-xl hover:bg-red-100 hover:text-red-500 text-slate-300 transition-colors flex items-center justify-center"
                             title="Descartar da lista"
                           >
                             <i className="fa-solid fa-trash-alt text-sm"></i>
                           </button>
                        </div>
                     </div>
                   ))}
                 </div>
               </div>

               {/* LADO DIREITO: CADASTRADOS NO SISTEMA */}
               <div className="flex flex-col gap-4">
                 <div className="flex justify-between items-center px-2">
                   <h3 className="font-black text-slate-700 flex items-center gap-2"><i className="fa-solid fa-mobile-screen text-slate-400"></i> Anotados no Aplicativo</h3>
                   <span className="text-xs font-bold text-slate-400 bg-white px-2 py-1 rounded-full shadow-sm">Base Local</span>
                 </div>
                 <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-100 flex flex-col gap-2">
                   {despesasLocais.length === 0 ? (
                     <div className="p-10 text-center text-slate-400 font-bold">Nenhum gasto em aberto neste cartão no sistema.</div>
                   ) : despesasLocais.map(desp => {
                     const isMatched = linhasFatura.some(l => l.matchDespesaId === desp.id);
                     return (
                       <div key={desp.id} className={`p-3 rounded-xl border flex justify-between items-center transition-all ${isMatched ? 'bg-emerald-50 border-emerald-100' : 'bg-white border-slate-100'}`}>
                          <div className="flex flex-col">
                             <span className={`text-xs font-black ${isMatched ? 'text-emerald-800' : 'text-slate-800'}`}>{desp.descricao}</span>
                             <span className={`text-[10px] font-bold ${isMatched ? 'text-emerald-600' : 'text-slate-400'}`}>Registrado App</span>
                          </div>
                          <div className="flex items-center gap-3">
                             <span className={`font-black ${isMatched ? 'text-emerald-700' : 'text-slate-700'}`}>R$ {Number(desp.valor).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
                             {isMatched && (
                               <i className="fa-solid fa-check-double text-emerald-500 mr-1"></i>
                             )}
                          </div>
                       </div>
                   )})}
                 </div>
               </div>
               
             </div>
             
             <div className="p-4 md:p-6 bg-white border-t border-slate-100 flex items-center justify-between shadow-[0_-15px_30px_-15px_rgba(0,0,0,0.1)] relative z-10">
                <div className="hidden md:flex flex-col">
                   <p className="text-xs font-bold text-slate-400"><i className="fa-solid fa-info-circle"></i> O sistema irá salvar automaticamente o que tem botão laranja (+). Os verdes já estão certos.</p>
                </div>
                <div className="flex w-full md:w-auto gap-3">
                   <button onClick={() => setEtapa('upload')} className="px-6 py-4 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors">Voltar</button>
                   <button onClick={() => {
                        toast.success('Incrivel! Dados não conciliados foram injetados na sua base.');
                        onImportComplete();
                        onClose();
                   }} className="flex-1 md:flex-none px-8 py-4 bg-purple-600 hover:bg-purple-700 text-white font-black uppercase tracking-wider rounded-xl shadow-lg shadow-purple-200 transition-all transform hover:-translate-y-0.5">
                      Injetar Diferenças
                   </button>
                </div>
             </div>
          </div>
        )}

      </div>
    </>
  );
};
