import re

file_path = r'D:\GitHub\fincanceiro\src\pages\Investimentos.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Imports
content = content.replace(
    "import { EventosInvestimentoRepository, EventoInvestimento } from '../services/db/EventosInvestimentoRepository';",
    "import { EventosInvestimentoRepository, EventoInvestimento } from '../services/db/EventosInvestimentoRepository';\nimport { ReceitasRepository } from '../services/db/ReceitasRepository';\nimport { FamilyRepository } from '../services/db/FamilyRepository';"
)

# 2. States
state_search = '''  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [eventos, setEventos] = useState<EventoInvestimento[]>([]);
  
  // Modals state
  const [isAporteModalOpen, setAporteModalOpen] = useState(false);
  const [isEventoModalOpen, setEventoModalOpen] = useState(false);
  const [isVendaModalOpen, setVendaModalOpen] = useState(false);'''

state_replacement = '''  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [eventos, setEventos] = useState<EventoInvestimento[]>([]);
  const [membros, setMembros] = useState<any[]>([]);
  
  // Modals state
  const [isAporteModalOpen, setAporteModalOpen] = useState(false);
  const [isEventoModalOpen, setEventoModalOpen] = useState(false);
  const [isVendaModalOpen, setVendaModalOpen] = useState(false);

  const [formAporte, setFormAporte] = useState({ ticker: '', data: new Date().toISOString().split('T')[0], tipo: 'Renda Variável', quantidade: '', valorUnitario: '', userId: currentUser?.uid || '' });
  const [formEvento, setFormEvento] = useState({ ticker: '', data: new Date().toISOString().split('T')[0], tipo: 'dividendos', valor: '' });
  const [formVenda, setFormVenda] = useState({ ticker: '', data: new Date().toISOString().split('T')[0], quantidade: '', valor: '', userId: currentUser?.uid || '' });'''

content = content.replace(state_search, state_replacement)

# 3. useEffect (Repos)
repo_injection_search = '''    const unsubEvt = evtRepo.listenEventos([currentUser.uid], (data) => setEventos(data));'''
repo_injection_replace = '''    const unsubEvt = evtRepo.listenEventos([currentUser.uid], (data) => setEventos(data));
    const famRepo = new FamilyRepository(currentUser.uid);
    famRepo.getConnectedMembersDetails().then(m => setMembros(m));'''

content = content.replace(repo_injection_search, repo_injection_replace)

# 4. Handlers
handlers_search = '''  // Formatter for tooltips
  const currencyFormatter = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const percentageFormatter = (value: number) => `${value.toFixed(2)}%`;'''

handlers_replace = '''  const ativosEmCarteira = Object.entries(carteira).filter(([ticker, item]) => item.qtd > 0.0001).map(([ticker]) => ticker);

  const handleNovoAporte = async (e: React.FormEvent) => {
     e.preventDefault();
     if (!formAporte.ticker || !formAporte.quantidade || !formAporte.valorUnitario) return;
     const repo = new InvestimentosRepository();
     const payload: Partial<Investimento> = {
         ticker: formAporte.ticker.toUpperCase(),
         data: formAporte.data,
         tipo: formAporte.tipo,
         quantidade: parseFloat(formAporte.quantidade),
         valorUnitario: parseFloat(formAporte.valorUnitario),
         valorTotal: parseFloat(formAporte.quantidade) * parseFloat(formAporte.valorUnitario)
     };
     try {
       await repo.addInvestimento(formAporte.userId || currentUser!.uid, payload);
       setAporteModalOpen(false);
       setFormAporte(prev => ({...prev, ticker: '', quantidade: '', valorUnitario: ''}));
       alert('Aporte registrado com sucesso!');
     } catch(err) {
       console.error(err); alert('Erro ao salvar aporte');
     }
  };

  const handleNovoEvento = async (e: React.FormEvent) => {
     e.preventDefault();
     if (!formEvento.ticker || !formEvento.valor) return;
     const repo = new EventosInvestimentoRepository();
     const payload: Partial<EventoInvestimento> = {
         ticker: formEvento.ticker.toUpperCase(),
         data: formEvento.data,
         tipo: formEvento.tipo,
         valor: parseFloat(formEvento.valor),
         impostoRetido: 0
     };
     try {
       await repo.addEvento(currentUser!.uid, payload);
       setEventoModalOpen(false);
       setFormEvento(prev => ({...prev, ticker: '', valor: ''}));
       alert('Rendimento registrado');
     } catch(err) {
       console.error(err); alert('Erro ao salvar evento');
     }
  };

  const handleNovaVenda = async (e: React.FormEvent) => {
     e.preventDefault();
     if (!formVenda.ticker || !formVenda.quantidade || !formVenda.valor) return;
     
     const qty = parseFloat(formVenda.quantidade);
     const val = parseFloat(formVenda.valor);
     
     const item = carteira[formVenda.ticker];
     if (!item || item.qtd < qty) {
        alert('Você não tem saldo suficiente para esta venda considerando a custódia atual das famílias selecionadas.');
        return;
     }

     if(window.confirm(`Confirma a Venda de ${qty} cotas de ${formVenda.ticker} gerando uma receita de R$ ${val}?`)) {
       try {
         const evtRepo = new EventosInvestimentoRepository();
         await evtRepo.addEvento(formVenda.userId || currentUser!.uid, {
            ticker: formVenda.ticker, data: formVenda.data, tipo: 'venda', quantidade: qty, valor: val
         });

         const recRepo = new ReceitasRepository(currentUser!.uid);
         await recRepo.addReceita({
            descricao: `Venda ${formVenda.ticker}`,
            valor: val, data: formVenda.data, categoriaId: 'investimentos', categoria: 'investimentos', recebido: true
         });
         
         setVendaModalOpen(false);
         setFormVenda(prev => ({...prev, ticker: '', quantidade: '', valor: ''}));
         alert('Venda quitada e lançada no fluxo de Caixa!');
       } catch(err) {
         console.error(err); alert('Erro ao registrar venda.');
       }
     }
  };

  // Formatter for tooltips
  const currencyFormatter = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const percentageFormatter = (value: number) => `${value.toFixed(2)}%`;'''

content = content.replace(handlers_search, handlers_replace)

# 5. Modals JSX
modals_search = '''      {/* MODALS */}
      {isAporteModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setAporteModalOpen(false) }}>
           <div className="modal-content border-l-4 border-blue-500">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-plus-circle text-blue-500 mr-2"></i>Novo Aporte</h3>
               <button className="text-gray-400 hover:text-gray-600" onClick={() => setAporteModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
             <form className="space-y-4">
                {/* Form fields identical to legacy */}
             </form>
           </div>
         </div>
      )}

      {isEventoModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setEventoModalOpen(false) }}>
           <div className="modal-content border-l-4 border-green-500">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-hand-holding-dollar text-green-500 mr-2"></i>Novo Rendimento</h3>
               <button className="text-gray-400 hover:text-gray-600" onClick={() => setEventoModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
           </div>
         </div>
      )}

      {isVendaModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setVendaModalOpen(false) }}>
           <div className="modal-content border-l-4 border-red-500">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-money-bill-wave text-red-500 mr-2"></i>Nova Venda</h3>
               <button className="text-gray-400 hover:text-gray-600" onClick={() => setVendaModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
           </div>
         </div>
      )}'''

modals_replace = '''      {/* MODALS */}
      {isAporteModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setAporteModalOpen(false) }}>
           <div className="modal-content border-l-4 border-blue-500 max-w-2xl overflow-y-auto max-h-[90vh]">
             <div className="flex justify-between items-center mb-6 sticky top-0 bg-white pb-2 border-b border-blue-50 z-10">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-plus-circle text-blue-500 mr-2"></i>Novo Aporte</h3>
               <button className="text-gray-400 hover:text-gray-600 bg-slate-100 p-2 rounded-full" onClick={() => setAporteModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleNovoAporte} className="grid grid-cols-1 md:grid-cols-2 gap-4">
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Ativo / Ticker</label>
                  <input required type="text" value={formAporte.ticker} onChange={e => setFormAporte({...formAporte, ticker: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none uppercase" placeholder="Ex: MXRF11, VILG11" />
               </div>
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Data</label>
                  <input required type="date" value={formAporte.data} onChange={e => setFormAporte({...formAporte, data: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none" />
               </div>
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Tipo</label>
                  <select required value={formAporte.tipo} onChange={e => setFormAporte({...formAporte, tipo: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none">
                     <option value="Renda Variável">Renda Variável</option>
                     <option value="Renda Fixa">Renda Fixa</option>
                     <option value="FII">Fundo Imobiliário</option>
                     <option value="Exterior">Exterior</option>
                     <option value="Outros">Outros</option>
                  </select>
               </div>
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Membro Proprietário</label>
                  <select required value={formAporte.userId} onChange={e => setFormAporte({...formAporte, userId: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none">
                     <option value={currentUser?.uid || ''}>Minha Carteira</option>
                     {membros.map(m => (
                        <option key={m.uid} value={m.uid}>{m.name || 'Familiar'}</option>
                     ))}
                  </select>
               </div>
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Quantidade (Cotas)</label>
                  <input required type="number" step="0.0001" value={formAporte.quantidade} onChange={e => setFormAporte({...formAporte, quantidade: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none" placeholder="0" />
               </div>
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Preço Unitário (R$)</label>
                  <input required type="number" step="0.01" value={formAporte.valorUnitario} onChange={e => setFormAporte({...formAporte, valorUnitario: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none" placeholder="0,00" />
               </div>
               <div className="md:col-span-2">
                 <div className="bg-slate-100 border border-blue-100 p-4 rounded-xl flex items-center justify-between shadow-inner mt-2 -mx-1">
                    <span className="text-gray-500 font-bold text-sm uppercase px-1">Total Investido</span>
                    <span className="text-blue-700 font-black text-2xl pr-1">R$ {((parseFloat(formAporte.quantidade) || 0) * (parseFloat(formAporte.valorUnitario) || 0)).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
                 </div>
               </div>
               <div className="md:col-span-2 mt-4">
                  <button type="submit" className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-xl shadow-blue-200 transition-all transform hover:scale-[1.01]">
                     <i className="fas fa-check mr-2"></i> Confirmar Aporte
                  </button>
               </div>
             </form>
           </div>
         </div>
      )}

      {isEventoModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setEventoModalOpen(false) }}>
           <div className="modal-content border-l-4 border-green-500 max-w-xl">
             <div className="flex justify-between items-center mb-6 border-b border-green-50 pb-2">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-hand-holding-dollar text-green-500 mr-2"></i>Novo Rendimento</h3>
               <button className="text-gray-400 hover:text-gray-600 bg-slate-100 p-2 rounded-full" onClick={() => setEventoModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>
             <form onSubmit={handleNovoEvento} className="space-y-4">
                <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Ativo / Emitente</label>
                   <select required value={formEvento.ticker} onChange={e => setFormEvento({...formEvento, ticker: e.target.value})} className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-300 outline-none">
                      <option value="">Selecione o fundo/ação pagador...</option>
                      {ativosEmCarteira.map(t => <option key={t} value={t}>{t}</option>)}
                   </select>
                   {ativosEmCarteira.length === 0 && <p className="text-[10px] text-red-500 mt-1 font-bold">Você não possui ativos na carteira para receber proventos.</p>}
                </div>
                <div className="grid grid-cols-2 gap-4">
                   <div>
                      <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Data Depósito</label>
                      <input required type="date" value={formEvento.data} onChange={e => setFormEvento({...formEvento, data: e.target.value})} className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-300 outline-none" />
                   </div>
                   <div>
                      <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Tipo Categoria</label>
                      <select required value={formEvento.tipo} onChange={e => setFormEvento({...formEvento, tipo: e.target.value})} className="w-full p-4 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-green-300 outline-none">
                         <option value="dividendos">Dividendos</option>
                         <option value="jcp">Juros s. Capital (JCP)</option>
                         <option value="rendimento">Rendimento Geral</option>
                      </select>
                   </div>
                </div>
                <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase text-emerald-800">Valor Líquido Recebido (R$)</label>
                   <input required type="number" step="0.01" value={formEvento.valor} onChange={e => setFormEvento({...formEvento, valor: e.target.value})} className="w-full p-5 bg-emerald-50 border-2 border-emerald-100 rounded-xl focus:ring-2 focus:ring-emerald-400 outline-none text-2xl font-black text-emerald-600" placeholder="0,00" />
                </div>
                <button type="submit" className="w-full py-4 mt-6 bg-green-600 hover:bg-green-700 text-white font-bold rounded-xl shadow-xl shadow-green-200 transition-all transform hover:scale-[1.01]">
                   <i className="fas fa-check mr-2"></i> Receber Provento
                </button>
             </form>
           </div>
         </div>
      )}

      {isVendaModalOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setVendaModalOpen(false) }}>
           <div className="modal-content border-l-4 border-red-500 max-w-2xl">
             <div className="flex justify-between items-center mb-6">
               <h3 className="text-lg font-bold text-gray-800"><i className="fas fa-money-bill-wave text-red-500 mr-2"></i>Nova Venda / Resgate</h3>
               <button className="text-gray-400 hover:text-gray-600 bg-slate-100 p-2 rounded-full" onClick={() => setVendaModalOpen(false)}><i className="fas fa-times"></i></button>
             </div>

             <div className="bg-red-50 p-4 rounded-xl mb-6 shadow-inner border border-red-100 flex items-start gap-4">
                <i className="fa-solid fa-triangle-exclamation text-red-500 text-xl mt-1"></i>
                <p className="text-xs text-red-700 font-medium">Lançar uma venda irá reduzir ou zerar a sua posição no ativo e lançar <b>automaticamente</b> a receita líquida diretamente no fluxo geral de Receitas do sistema, preservando a coerência patrimonial.</p>
             </div>

             <form onSubmit={handleNovaVenda} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Ativo para Venda</label>
                   <select required value={formVenda.ticker} onChange={e => setFormVenda({...formVenda, ticker: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none">
                      <option value="">Selecione ativo que você tem em custódia...</option>
                      {ativosEmCarteira.map(t => <option key={t} value={t}>{t}</option>)}
                   </select>
                </div>
                <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Data da Liquidação</label>
                   <input required type="date" value={formVenda.data} onChange={e => setFormVenda({...formVenda, data: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none" />
                </div>
                <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Proprietário da Venda</label>
                   <select required value={formVenda.userId} onChange={e => setFormVenda({...formVenda, userId: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none">
                     <option value={currentUser?.uid || ''}>Minha Carteira</option>
                     {membros.map(m => (
                        <option key={m.uid} value={m.uid}>{m.name || 'Familiar'}</option>
                     ))}
                   </select>
                </div>
                <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase text-slate-700">Quantidade Liquidada</label>
                   <input required type="number" step="0.0001" value={formVenda.quantidade} onChange={e => setFormVenda({...formVenda, quantidade: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none" placeholder="0" />
                   {formVenda.ticker && carteira[formVenda.ticker] && (
                      <p className="text-[10px] items-center text-slate-400 mt-1 font-bold">Máximo disponível: {carteira[formVenda.ticker].qtd}</p>
                   )}
                </div>
                <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase text-slate-700">Valor Bruto Recebido (R$)</label>
                   <input required type="number" step="0.01" value={formVenda.valor} onChange={e => setFormVenda({...formVenda, valor: e.target.value})} className="w-full p-3 bg-emerald-50 border-2 border-emerald-100 rounded-xl focus:ring-2 focus:ring-emerald-300 outline-none font-bold shadow-sm" placeholder="0,00" />
                </div>
                <div className="md:col-span-2 mt-4">
                  <button type="submit" className="w-full py-4 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-xl shadow-red-200 transition-all transform hover:scale-[1.01]">
                     <i className="fas fa-donate mr-2"></i> Confirmar Venda e Injetar Capital
                  </button>
                </div>
             </form>
           </div>
         </div>
      )}'''

if modals_search in content:
    content = content.replace(modals_search, modals_replace)
else:
    print("WARNING: Modals NOT REPLACED")

with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print("success")
