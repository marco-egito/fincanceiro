import React, { useState, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { collection, doc, serverTimestamp } from 'firebase/firestore';
import { Despesa, DespesasRepository } from '../services/db/DespesasRepository';
import { Cartao, CartoesRepository } from '../services/db/CartoesRepository';
import { toast } from 'react-hot-toast';
import * as pdfjsLib from 'pdfjs-dist';
import PdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?worker';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import { db } from '../services/firebase';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { ConfigRepository, UserConfig } from '../services/db/ConfigRepository';
import { analisarFaturaCompleta } from '../utils/geminiAI';
import { commitInChunks } from '../utils/firestoreBatch';
import { findExistingImportRegistryIds } from '../utils/importRegistry';
import {
  buildInvoiceImportCommitItems,
  buildInvoiceImportDrafts,
  extractInvoiceLinesFromText,
  filterInvoiceCandidateExpenses,
  reconcileInvoiceLines,
  summarizeInvoiceImportDrafts,
  summarizeInvoiceConciliation,
  type InvoiceImportDraft,
  type LinhaFaturaConciliacao,
} from '../features/conciliacao/conciliacaoFaturaRules';

// Inicializa a instância do web worker de forma nativa e protegida pelo próprio compilador do Vite
pdfjsLib.GlobalWorkerOptions.workerPort = new PdfWorker();

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (result: { importedCount: number; duplicateCount: number }) => void;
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
  const [linhasFatura, setLinhasFatura] = useState<LinhaFaturaConciliacao[]>([]);
  const [importDrafts, setImportDrafts] = useState<InvoiceImportDraft[]>([]);
  const [despesasLocais, setDespesasLocais] = useState<Despesa[]>([]);
  const [etapa, setEtapa] = useState<'upload' | 'conciliacao'>('upload');
  const [categorias, setCategorias] = useState<CategoriaConfig[]>([]);
  
  const [cartoes, setCartoes] = useState<Cartao[]>([]);
  const [selectedCartao, setSelectedCartao] = useState<string>('');
  const [senhaPdf, setSenhaPdf] = useState<string>('');
  const [config, setConfig] = useState<UserConfig | null>(null);
  const [usarIA, setUsarIA] = useState(false);
  const initializedIARef = useRef(false);

  React.useEffect(() => {
    if (!currentUser) return;
    const repo = new CartoesRepository(currentUser.uid);
    const unsub = repo.listenCartoes((data) => setCartoes(data));
    const unsubCategorias = AdminRepository.listenCategorias((data) => {
      setCategorias(data.filter((categoria) => categoria.ativo && categoria.tipo === 'despesa'));
    });
    const confRepo = new ConfigRepository(currentUser.uid);
    const unsubConf = confRepo.listenConfig((data) => {
      setConfig(data);
      if (data.geminiApiKey && !initializedIARef.current) {
         setUsarIA(true);
         initializedIARef.current = true;
      }
    });
    return () => {
      unsub();
      unsubCategorias();
      unsubConf();
    };
  }, [currentUser]);

  React.useEffect(() => {
    if (isOpen) {
      return;
    }

    setLoading(false);
    setLinhasFatura([]);
    setImportDrafts([]);
    setDespesasLocais([]);
    setEtapa('upload');
    setSenhaPdf('');
  }, [isOpen]);

  const selectedCartaoObj = cartoes.find((cartao) => cartao.id === selectedCartao) || null;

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

  const handleFileWithAI = async (file: File) => {
    if (!config?.geminiApiKey) {
      toast.error('Chave da Inteligência Artificial não configurada.');
      return;
    }
    setLoading(true);
    toast.loading('IA lendo fatura... isso pode levar uns segundos dependendo do tamanho.', { id: 'ai-toast' });
    try {
      const buffer = await file.arrayBuffer();
      // Converter para base64
      let binary = '';
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const base64Data = window.btoa(binary);
      
      const resultados = await analisarFaturaCompleta(base64Data, file.type, config.geminiApiKey);
      
      if (resultados.length === 0) {
        toast.error('A IA não conseguiu encontrar compras válidas na imagem/fatura.', { id: 'ai-toast' });
        setLoading(false);
        return;
      }
      
      const linhas: LinhaFaturaConciliacao[] = resultados.map((r, i) => {
        const catSugeridaLower = r.categoriaSugerida.toLowerCase();
        const categoriaAchada = categorias.find(c => 
           c.nome.toLowerCase() === catSugeridaLower || 
           catSugeridaLower.includes(c.nome.toLowerCase())
        );
        
        const dataArr = r.data.split('-');
        const dataFormatada = dataArr.length === 3 ? `${dataArr[2]}/${dataArr[1]}` : r.data;
        
        return {
          id: `ai-${Date.now()}-${i}`,
          dataStr: dataFormatada,
          descricao: r.descricao,
          valor: r.valor,
          importable: true,
          ignorar: false,
          matchDespesaId: undefined,
          categoriaId: categoriaAchada ? categoriaAchada.id : '',
          suggestedCategoriaId: categoriaAchada ? categoriaAchada.id : undefined
        };
      });
      
      toast.success(`Pronto! IA extraiu ${linhas.length} compras.`, { id: 'ai-toast' });
      buscarDespesasDoMes(linhas);
      
    } catch (err: unknown) {
      console.error(err);
      toast.error('O Google Gemini recusou a leitura ou estourou a cota. Tente mais tarde!', { id: 'ai-toast' });
      setLoading(false);
    }
  };

  const handleFileChange = (file: File) => {
    if (usarIA) {
      handleFileWithAI(file);
    } else {
      if (file.type !== 'application/pdf') {
        toast.error('O leitor clássico só entende .PDF. Para ler imagens, ligue a Inteligência Artificial!');
        return;
      }
      extrairTextoPdf(file);
    }
  };

  const processarExtratoFatura = (texto: string) => {
    const linhas = extractInvoiceLinesFromText(texto);

    if (linhas.length === 0) {
      if (texto.replace(/\s+/g, ' ').trim().length < 50) {
         toast.error('O PDF do seu banco está como IMAGEM/VETOR em vez de texto (comum no Banco Inter). O Leitor não consegue extrair.', { duration: 6000 });
      } else {
         toast.error('Nenhum gasto legível encontrado na fatura.');
      }
      setLoading(false);
      return;
    }
    
    buscarDespesasDoMes(linhas);
  };

  const buscarDespesasDoMes = async (linhasLidas: LinhaFaturaConciliacao[]) => {
    if(!currentUser) return;
    const repo = new DespesasRepository(currentUser.uid);
    // Para simplificar, busca todas (na vida real usaríamos o filtro de mês da fatura)
    const unsubscribe = repo.listenDespesas('all', 'all', [currentUser.uid], (dados) => {
       const despesasPossiveis = filterInvoiceCandidateExpenses(dados, selectedCartao);
       const linhasCon = reconcileInvoiceLines(linhasLidas, despesasPossiveis);
       const drafts = buildInvoiceImportDrafts(linhasCon, dados, selectedCartao);
       
       setLinhasFatura(linhasCon);
       setImportDrafts(drafts);
       setDespesasLocais(despesasPossiveis);
       setEtapa('conciliacao');
       setLoading(false);
       unsubscribe();
    });
  };

  const excluirLinhaFatura = (idToRemove: string) => {
    setLinhasFatura(curr => curr.filter(l => l.id !== idToRemove));
    setImportDrafts((current) => current.filter((draft) => draft.id !== idToRemove));
  };

  const updateDraft = (draftId: string, updates: Partial<InvoiceImportDraft>) => {
    setImportDrafts((current) =>
      current.map((draft) => (draft.id === draftId ? { ...draft, ...updates } : draft))
    );
  };

  const handleImportarDiferencas = async () => {
    if (!currentUser || !selectedCartaoObj) {
      toast.error('Selecione um cartão válido antes de importar.');
      return;
    }

    const importSummary = summarizeInvoiceImportDrafts(importDrafts);
    if (importSummary.selectedCount === 0) {
      toast.error('Nenhuma diferença selecionada para importar.');
      return;
    }

    if (importSummary.missingCategoryCount > 0) {
      toast.error('Defina a categoria de todas as diferenças selecionadas antes de importar.');
      return;
    }

    const docsToPersist = buildInvoiceImportCommitItems({
      userId: currentUser.uid,
      cartaoId: selectedCartaoObj.id || selectedCartao,
      nomeCartao: selectedCartaoObj.nome,
      drafts: importDrafts,
    });

    if (docsToPersist.length === 0) {
      toast.error('Nenhuma linha elegível foi encontrada para importação.');
      return;
    }

    setLoading(true);
    try {
      const existingRegistryIds = await findExistingImportRegistryIds(
        db,
        docsToPersist.map((item) => item.registryId)
      );
      const docsToImport = docsToPersist.filter((item) => !existingRegistryIds.has(item.registryId));
      const duplicateCount = docsToPersist.length - docsToImport.length;

      if (docsToImport.length === 0) {
        toast('Todas as diferenças selecionadas já foram importadas anteriormente.');
        setLoading(false);
        return;
      }

      await commitInChunks(db, docsToImport, (batch, item) => {
        const expenseRef = doc(collection(db, 'despesas'));
        batch.set(expenseRef, {
          ...item.expenseData,
          createdAt: serverTimestamp(),
          importedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'import_registry', item.registryId), {
          ...item.registryData,
          createdAt: serverTimestamp(),
        });
      }, 200);

      onImportComplete({
        importedCount: docsToImport.length,
        duplicateCount,
      });
      toast.success(
        duplicateCount > 0
          ? `Fatura conciliada: ${docsToImport.length} novas despesas e ${duplicateCount} duplicadas ignoradas.`
          : `Fatura conciliada com ${docsToImport.length} novas despesas.`
      );
      onClose();
    } catch (error) {
      console.error(error);
      toast.error('Não foi possível importar as diferenças da fatura.');
    } finally {
      setLoading(false);
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  if (!isOpen) return null;

  const resumoConciliacao = summarizeInvoiceConciliation(linhasFatura);
  const resumoImportacao = summarizeInvoiceImportDrafts(importDrafts);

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
                  
                  {/* Toggle IA */}
                  {config?.geminiApiKey && (
                    <div className="w-full bg-indigo-50/50 p-4 rounded-2xl border border-indigo-100 flex items-center justify-between shadow-sm">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 shadow-inner">
                          <i className="fa-solid fa-wand-magic-sparkles"></i>
                        </div>
                        <div>
                          <h4 className="font-black text-indigo-900 text-sm">Leitura Inteligente (IA)</h4>
                          <p className="text-[11px] font-bold text-indigo-700/60 leading-tight mt-0.5">Lê imagens, PDFs do Inter e auto-categoriza.</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setUsarIA(!usarIA)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${usarIA ? 'bg-indigo-600 shadow-inner' : 'bg-slate-300'}`}
                      >
                        <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${usarIA ? 'translate-x-6' : 'translate-x-1'}`} />
                      </button>
                    </div>
                  )}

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
                  {!usarIA && (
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
                  )}

                  <div 
                    onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={(e) => { if (selectedCartao) handleDrop(e); else toast.error('Selecione um cartão primeiro!') }}
                    className={`w-full border-4 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center text-center transition-all ${!selectedCartao ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed' : 'border-slate-200 hover:border-purple-300 hover:bg-purple-50/30 cursor-pointer group'}`}
                    onClick={() => { if (selectedCartao) fileInputRef.current?.click(); else toast.error('Selecione um cartão primeiro!') }}
                  >
                    <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center shadow-lg mb-6 group-hover:scale-110 transition-transform">
                      <i className={`fa-solid ${usarIA ? 'fa-wand-magic-sparkles text-indigo-500' : 'fa-upload text-purple-500'} text-3xl`}></i>
                    </div>
                    <h3 className="text-lg font-black text-slate-700 mb-2">3. Solte {usarIA ? 'a Imagem ou PDF' : 'o PDF da sua Fatura'} aqui</h3>
                    <p className="text-sm font-medium text-slate-500 mb-6 max-w-xs">{usarIA ? 'Formatos suportados: PNG, JPG, JPEG ou PDF de qualquer banco.' : 'Suportamos apenas PDF do Nubank, Itaú, Santander, Banco do Brasil e C6.'}</p>
                    <button disabled={!selectedCartao} className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-300 text-white font-bold py-3 px-8 rounded-full shadow-lg transition-colors">
                       Procurar no Computador
                    </button>
                    <input type="file" className="hidden" accept=".pdf, .png, .jpg, .jpeg" ref={fileInputRef} onChange={(e) => e.target.files && handleFileChange(e.target.files[0])} />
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
                  {importDrafts.map((linha) => (
                     <div key={linha.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex justify-between items-center">
                        <div className="flex flex-1 flex-col">
                           <span className="text-xs font-black text-slate-800">{linha.descricao}</span>
                           <span className="text-[10px] font-bold text-slate-400">{linha.dataStr}</span>
                           {linha.importable && (
                             <div className="mt-2 flex flex-col gap-2">
                               <select
                                 value={linha.categoriaId}
                                 onChange={(event) => updateDraft(linha.id, { categoriaId: event.target.value, ignorar: false })}
                                 className="w-full max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-100"
                               >
                                 <option value="">Selecione a categoria da diferença...</option>
                                 {categorias.map((categoria) => (
                                   <option key={categoria.id} value={categoria.id}>
                                     {categoria.nome}
                                   </option>
                                 ))}
                               </select>
                               {linha.suggestedCategoriaId && (
                                 <span className="text-[10px] font-bold text-purple-500">
                                   Sugestão automática aplicada com base no seu histórico.
                                 </span>
                               )}
                             </div>
                           )}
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
                           ) : linha.importable ? (
                             <button
                               type="button"
                               onClick={() => updateDraft(linha.id, { ignorar: !linha.ignorar })}
                               className={`w-auto min-w-[42px] px-2 h-8 rounded-full flex items-center justify-center shrink-0 shadow-inner text-[10px] font-black transition-colors ${
                                 linha.ignorar
                                   ? 'bg-slate-200 text-slate-600'
                                   : 'bg-orange-100 text-orange-600'
                               }`}
                               title={linha.ignorar ? 'Ignorada da importação' : 'Será importada como nova despesa'}
                             >
                               {linha.ignorar ? 'Ign.' : <i className="fa-solid fa-plus" />}
                             </button>
                           ) : (
                             <div
                               className="w-8 h-8 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0 shadow-inner"
                               title="Linha sem data confiável para importação automática"
                             >
                               <i className="fa-solid fa-triangle-exclamation"></i>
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
                   <p className="text-xs font-bold text-slate-400">
                     <i className="fa-solid fa-info-circle"></i> {resumoConciliacao.matchedCount} conciliadas, {resumoConciliacao.unmatchedCount} ainda pendentes e {resumoConciliacao.creditCount} créditos/descontos detectados.
                   </p>
                   <p className="mt-1 text-xs font-bold text-slate-400">
                     <i className="fa-solid fa-wand-magic-sparkles"></i> {resumoImportacao.selectedCount} diferenças selecionadas para importar e {resumoImportacao.missingCategoryCount} ainda sem categoria.
                   </p>
                </div>
                <div className="flex w-full md:w-auto gap-3">
                  <button onClick={() => setEtapa('upload')} className="px-6 py-4 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors">Voltar</button>
                   <button
                     disabled={loading || resumoImportacao.selectedCount === 0}
                     onClick={() => { void handleImportarDiferencas(); }}
                     className="flex-1 md:flex-none px-8 py-4 bg-purple-600 hover:bg-purple-700 disabled:bg-slate-300 disabled:shadow-none text-white font-black uppercase tracking-wider rounded-xl shadow-lg shadow-purple-200 transition-all transform hover:-translate-y-0.5 disabled:translate-y-0"
                   >
                      {loading ? <i className="fa-solid fa-circle-notch fa-spin" /> : 'Injetar Diferenças'}
                   </button>
                </div>
             </div>
          </div>
        )}

      </div>
    </>
  );
};
