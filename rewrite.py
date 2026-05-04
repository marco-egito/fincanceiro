import re

file_path = r'D:\GitHub\fincanceiro\src\pages\Despesas.tsx'
with open(file_path, 'r', encoding='utf-8') as f:
    content = f.read()

# 1. Imports
content = content.replace(
    "import { DashboardFilters, FilterState } from '../components/DashboardFilters';",
    "import { DashboardFilters, FilterState } from '../components/DashboardFilters';\nimport { CartoesRepository, Cartao } from '../services/db/CartoesRepository';\nimport { FamilyRepository } from '../services/db/FamilyRepository';"
)

# 2. States
state_replacement = '''  // Modal States
  const [isModalDespesaOpen, setModalDespesaOpen] = useState(false);
  const [isModalFaturaOpen, setModalFaturaOpen] = useState(false);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});
  
  const [cartoes, setCartoes] = useState<Record<string, Cartao>>({});
  const [membros, setMembros] = useState<any[]>([]);

  const [formDespesa, setFormDespesa] = useState({
     descricao: '', valor: '', data: new Date().toISOString().split('T')[0],
     pessoa: '', categoria: 'moradia', formaPagamento: 'vista', status: 'pago',
     cartaoId: '', parcelas: '1', parcelasPagas: '0'
  });

  const [fatCartaoId, setFatCartaoId] = useState('');
  const [fatMesAno, setFatMesAno] = useState('');
  const [fatFaturaAtual, setFatFaturaAtual] = useState(0);
  const [fatDetalhe, setFatDetalhe] = useState('');
  const [fatValorPago, setFatValorPago] = useState('');'''

content = content.replace(
    """  // Modal States
  const [isModalDespesaOpen, setModalDespesaOpen] = useState(false);
  const [isModalFaturaOpen, setModalFaturaOpen] = useState(false);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});""",
    state_replacement
)

# 3. useEffect (Repos)
repo_injection = '''    const unsubCat = AdminRepository.listenCategorias((cats) => {
       const catMap = cats.reduce((acc, cat) => ({...acc, [cat.id]: cat}), {});
       setCategorias(catMap);
    });

    const cartoesRepo = new CartoesRepository(currentUser.uid);
    const unsubCartoes = cartoesRepo.listenCartoes((data) => {
       setCartoes(data.reduce((acc, c) => ({...acc, [c.id!]: c}), {}));
    });

    const familyRepo = new FamilyRepository(currentUser.uid);
    familyRepo.getConnectedMembersDetails().then(m => setMembros(m));'''

content = content.replace(
    """    const unsubCat = AdminRepository.listenCategorias((cats) => {
       const catMap = cats.reduce((acc, cat) => ({...acc, [cat.id]: cat}), {});
       setCategorias(catMap);
    });""",
    repo_injection
)

content = content.replace(
    """    return () => {
      unsub();
      unsubCat();
    };""",
    """    return () => {
      unsub();
      unsubCat();
      unsubCartoes();
    };"""
)

# 4. Handlers
handlers_code = '''  // ================= HANDLERS DE FORMS =================
  useEffect(() => {
    if (!fatCartaoId || !fatMesAno) {
       setFatFaturaAtual(0);
       setFatDetalhe('Selecione cartão e data...');
       setFatValorPago('');
       return;
    }
    const cartao = cartoes[fatCartaoId];
    if (!cartao) return;

    const diaFechamento = cartao.fechamento || cartao.diaFechamento || 1;
    const [ano, mes] = fatMesAno.split('-').map(Number);
    let startDate = '';
    let endDate = '';

    if (diaFechamento > 1) {
      const dtInicio = new Date(ano, mes - 2, diaFechamento + 1);
      const dtFim = new Date(ano, mes - 1, diaFechamento);
      startDate = dtInicio.toISOString().split('T')[0];
      endDate = dtFim.toISOString().split('T')[0];
    } else {
      startDate = `${ano}-${String(mes).padStart(2, '0')}-01`;
      endDate = `${ano}-${String(mes).padStart(2, '0')}-31`;
    }
    setFatDetalhe(`Período de corte: ${startDate.split('-').reverse().join('/')} até ${endDate.split('-').reverse().join('/')}`);

    const repo = new DespesasRepository(currentUser!.uid);
    repo.getDespesasPendentesCartao(fatCartaoId, startDate, endDate).then(res => {
       setFatFaturaAtual(res.total);
       setFatValorPago(res.total.toFixed(2));
    });
  }, [fatCartaoId, fatMesAno, cartoes, currentUser]);

  const handleSalvarDespesa = async (e: React.FormEvent) => {
     e.preventDefault();
     if (!formDespesa.descricao || !formDespesa.valor) return;
     const repo = new DespesasRepository(currentUser!.uid);
     const dados: any = {
        descricao: formDespesa.descricao,
        valor: parseFloat(formDespesa.valor),
        data: formDespesa.data,
        categoriaId: formDespesa.categoria,
        categoria: formDespesa.categoria,
        formaPagamento: formDespesa.formaPagamento,
        pago: formDespesa.status === 'pago',
        status: formDespesa.status,
        userId: currentUser!.uid,
        pessoa: formDespesa.pessoa || currentUser!.uid
     };
     if (formDespesa.formaPagamento === 'cartao_credito') {
        if (!formDespesa.cartaoId) { alert('Selecione um cartão válido.'); return; }
        const cartaoOpt = cartoes[formDespesa.cartaoId];
        dados.cartaoId = formDespesa.cartaoId;
        dados.nomeCartao = cartaoOpt ? cartaoOpt.nome : 'Cartão';
        dados.totalParcelas = parseInt(formDespesa.parcelas) || 1;
        dados.parcelasPagas = parseInt(formDespesa.parcelasPagas) || 0;
     }

     try {
       await repo.addDespesa(dados);
       setModalDespesaOpen(false);
       setFormDespesa(prev => ({...prev, descricao: '', valor: ''}));
     } catch (err) {
       console.error(err);
       alert('Erro ao salvar despesa.');
     }
  };

  const handlePagarFatura = async (e: React.FormEvent) => {
     e.preventDefault();
     const valPago = parseFloat(fatValorPago);
     if (valPago <= 0 || isNaN(valPago)) { alert('Valor inválido.'); return; }
     const cartao = cartoes[fatCartaoId];
     if (!cartao) return;

     const diaFechamento = cartao.fechamento || cartao.diaFechamento || 1;
     const [ano, mes] = fatMesAno.split('-').map(Number);
     let startDate = ''; let endDate = '';
     if (diaFechamento > 1) {
        const dtInicio = new Date(ano, mes - 2, diaFechamento + 1);
        const dtFim = new Date(ano, mes - 1, diaFechamento);
        startDate = dtInicio.toISOString().split('T')[0];
        endDate = dtFim.toISOString().split('T')[0];
     } else {
        startDate = `${ano}-${String(mes).padStart(2, '0')}-01`;
        endDate = `${ano}-${String(mes).padStart(2, '0')}-31`;
     }

     if (window.confirm(`Confirma o pagamento de R$ ${valPago.toFixed(2)} referente à fatura de ${cartao.nome}?`)) {
        try {
           const repo = new DespesasRepository(currentUser!.uid);
           await repo.pagarFaturaCartao(fatCartaoId, cartao.nome, fatMesAno, valPago, fatFaturaAtual, startDate, endDate);
           alert('Pagamento processado com sucesso!');
           setModalFaturaOpen(false);
           setFatCartaoId(''); setFatMesAno('');
        } catch (err) {
           console.error(err);
           alert('Erro ao processar pagamento.');
        }
     }
  };

  const opcoesCartao ='''

content = content.replace("  const opcoesCartao =", handlers_code)

# 5. Modals Replacement
modals_search = '''      {isModalDespesaOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalDespesaOpen(false) }}>
            <div className="modal-content border-l-4 border-red-500">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-arrow-up-right-dots text-red-500"></i> Nova Despesa</h3>
                 <button onClick={() => setModalDespesaOpen(false)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times text-xl"></i></button>
               </div>
               <div className="text-slate-400 italic">Formulário de Despesa...</div>
            </div>
         </div>
      )}

      {isModalFaturaOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalFaturaOpen(false) }}>
            <div className="modal-content border-l-4 border-slate-800">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-file-invoice-dollar text-slate-800"></i> Pagar Fatura</h3>
                 <button onClick={() => setModalFaturaOpen(false)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times text-xl"></i></button>
               </div>
               <div className="text-slate-400 italic">Formulário de Fatura...</div>
            </div>
         </div>
      )}'''

modals_replacement = '''      {isModalDespesaOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalDespesaOpen(false) }}>
            <div className="modal-content border-l-4 border-red-500 max-w-4xl relative overflow-y-auto max-h-[90vh]">
               <div className="flex justify-between items-center mb-6 sticky top-0 bg-white z-10 pb-4 border-b border-slate-100">
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-minus-circle text-red-500"></i> Nova Despesa</h3>
                 <button onClick={() => setModalDespesaOpen(false)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times text-xl bg-slate-100 p-2 rounded-full"></i></button>
               </div>
               
               <form onSubmit={handleSalvarDespesa} className="grid grid-cols-1 md:grid-cols-4 gap-4 p-1">
                 <div className="md:col-span-2">
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Descrição</label>
                   <input required type="text" value={formDespesa.descricao} onChange={e => setFormDespesa({...formDespesa, descricao: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all" placeholder="Ex: Mercado Semanal" />
                 </div>
                 <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Valor (R$)</label>
                   <input required type="number" step="0.01" value={formDespesa.valor} onChange={e => setFormDespesa({...formDespesa, valor: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all" placeholder="0,00" />
                 </div>
                 <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Data</label>
                   <input required type="date" value={formDespesa.data} onChange={e => setFormDespesa({...formDespesa, data: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all" />
                 </div>
                 <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Membro</label>
                   <select required value={formDespesa.pessoa} onChange={e => setFormDespesa({...formDespesa, pessoa: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all">
                     <option value={currentUser?.uid || ''}>Minhas Despesas</option>
                     {membros.map(m => (
                        <option key={m.uid} value={m.uid}>{m.name || 'Familiar'}</option>
                     ))}
                   </select>
                 </div>
                 <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Categoria</label>
                   <select required value={formDespesa.categoria} onChange={e => setFormDespesa({...formDespesa, categoria: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all">
                     {Object.values(categorias).map(c => (
                        <option key={c.id} value={c.id}>{c.nome}</option>
                     ))}
                   </select>
                 </div>
                 <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Forma Pagto.</label>
                   <select required value={formDespesa.formaPagamento} onChange={e => setFormDespesa({...formDespesa, formaPagamento: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all">
                     <option value="vista">À Vista / Débito</option>
                     <option value="pix">PIX</option>
                     <option value="cartao_credito">Cartão de Crédito</option>
                   </select>
                 </div>
                 <div>
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Status</label>
                   <select required value={formDespesa.status} onChange={e => setFormDespesa({...formDespesa, status: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none transition-all">
                     <option value="pago">Pago</option>
                     <option value="pendente">Pendente</option>
                   </select>
                 </div>
                 {formDespesa.formaPagamento === 'cartao_credito' && (
                    <div className="md:col-span-4 bg-red-50 p-4 rounded-xl border border-red-100 mt-2">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block mb-2 text-xs font-bold text-red-700 uppercase">Cartão Utilizado</label>
                          <select value={formDespesa.cartaoId} onChange={e => setFormDespesa({...formDespesa, cartaoId: e.target.value})} className="w-full p-3 bg-white border border-red-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none">
                            <option value="">Selecione o cartão...</option>
                            {Object.values(cartoes).map(c => (
                               <option key={c.id} value={c.id}>{c.nome}</option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block mb-2 text-xs font-bold text-red-700 uppercase">Parcelas Totais</label>
                          <input type="number" min="1" max="48" value={formDespesa.parcelas} onChange={e => setFormDespesa({...formDespesa, parcelas: e.target.value})} className="w-full p-3 bg-white border border-red-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none" />
                        </div>
                        <div>
                          <label className="block mb-2 text-xs font-bold text-red-700 uppercase">Já Pagas</label>
                          <input type="number" min="0" max="48" value={formDespesa.parcelasPagas} onChange={e => setFormDespesa({...formDespesa, parcelasPagas: e.target.value})} className="w-full p-3 bg-white border border-red-200 rounded-xl focus:ring-2 focus:ring-red-200 outline-none" title="Quantas parcelas já foram pagas?" />
                        </div>
                      </div>
                    </div>
                 )}
                 <div className="md:col-span-4 mt-4">
                   <button type="submit" className="w-full py-4 bg-red-600 hover:bg-red-700 text-white font-bold rounded-xl shadow-lg shadow-red-200 transition-all transform hover:scale-[1.01]">
                     <i className="fas fa-save mr-2"></i> Lançar Despesa
                   </button>
                 </div>
               </form>
            </div>
         </div>
      )}

      {isModalFaturaOpen && (
         <div className="modal-overlay open" onClick={(e) => { if (e.target === e.currentTarget) setModalFaturaOpen(false) }}>
            <div className="modal-content border-l-4 border-slate-800 max-w-lg">
               <div className="flex justify-between items-center mb-6">
                 <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2"><i className="fas fa-file-invoice-dollar text-slate-800"></i> Pagar Fatura</h3>
                 <button onClick={() => setModalFaturaOpen(false)} className="text-gray-400 hover:text-gray-600"><i className="fas fa-times text-xl bg-slate-100 p-2 rounded-full"></i></button>
               </div>
               
               <form onSubmit={handlePagarFatura} className="space-y-4 pt-2">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                   <div>
                     <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Cartão</label>
                     <select required value={fatCartaoId} onChange={e => setFatCartaoId(e.target.value)} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-slate-200 outline-none font-medium">
                       <option value="">Selecione...</option>
                       {Object.values(cartoes).map(c => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                       ))}
                     </select>
                   </div>
                   <div>
                     <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Mês de Referência</label>
                     <input required type="month" value={fatMesAno} onChange={e => setFatMesAno(e.target.value)} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-slate-200 outline-none font-medium" />
                   </div>
                 </div>

                 <div className="bg-slate-100 p-4 rounded-xl text-center shadow-inner mt-4 border border-slate-200 border-dashed">
                   <p className="text-xs text-slate-500 uppercase font-black tracking-wide">Total da Fatura (Pendente)</p>
                   <p className="text-3xl font-black text-slate-800 my-1">R$ {fatFaturaAtual.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</p>
                   <p className="text-[10px] uppercase font-bold text-slate-400">{fatDetalhe}</p>
                 </div>

                 <div className="mt-6">
                   <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Valor a Pagar (R$)</label>
                   <input required type="number" step="0.01" value={fatValorPago} onChange={e => setFatValorPago(e.target.value)} className="w-full p-4 bg-white border-2 border-emerald-100 rounded-xl focus:ring-2 focus:ring-emerald-400 outline-none font-bold text-2xl text-emerald-600 transition-colors" placeholder="0,00" />
                   {parseFloat(fatValorPago) < fatFaturaAtual && fatFaturaAtual > 0 && parseFloat(fatValorPago) > 0 && (
                      <p className="text-xs text-red-600 mt-3 font-bold bg-red-50 p-3 rounded-lg border border-red-100 shadow-sm"><i className="fa-solid fa-triangle-exclamation mr-1"></i> Atenção: Pagamento parcial detectado. O restante (R$ {(fatFaturaAtual - parseFloat(fatValorPago)).toLocaleString('pt-BR', {minimumFractionDigits:2})}) será lançado como dívida aberta para o cartão no próximo mês!</p>
                   )}
                 </div>

                 <button type="submit" className="w-full py-4 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl shadow-lg shadow-slate-300 transition-all transform hover:scale-[1.01] mt-6">
                   <i className="fas fa-check-double mr-2"></i> Confirmar Pagamento Local
                 </button>
               </form>
            </div>
         </div>
      )}'''

if modals_search in content:
    content = content.replace(modals_search, modals_replacement)
else:
    print("WARNING: Modal search text not found perfectly.")
    
with open(file_path, 'w', encoding='utf-8') as f:
    f.write(content)

print('Success')
