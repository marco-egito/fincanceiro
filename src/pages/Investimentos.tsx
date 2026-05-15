import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../services/firebase';
import { InvestimentosRepository, Investimento } from '../services/db/InvestimentosRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';
import { EventosInvestimentoRepository, EventoInvestimento } from '../services/db/EventosInvestimentoRepository';
import { FamilyMember, FamilyRepository } from '../services/db/FamilyRepository';
import { CaixinhasRepository, Caixinha } from '../services/db/CaixinhasRepository';
import { ReceitasRepository } from '../services/db/ReceitasRepository';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell, Legend, LineChart, Line } from 'recharts';
import { todayIsoDate } from '../utils/date';
import { buildInvestmentMetrics } from '../features/investimentos/investmentMetrics';
import {
  AporteFormState,
  EventoFormState,
  InvestmentModals,
  VendaFormState,
} from '../features/investimentos/InvestmentModals';

export const Investimentos = () => {
  const { currentUser } = useAuth();
  
  const [activeTab, setActiveTab] = useState<'aportes'|'carteira'|'eventos'|'vendas'|'evolucao'>('aportes');
  const [investimentos, setInvestimentos] = useState<Investimento[]>([]);
  const [eventos, setEventos] = useState<EventoInvestimento[]>([]);
  const [caixinhas, setCaixinhas] = useState<Caixinha[]>([]);
  const [membros, setMembros] = useState<FamilyMember[]>([]);
  const [filters, setFilters] = useState<FilterState | null>(null);
  
  // Modals state
  const [isAporteModalOpen, setAporteModalOpen] = useState(false);
  const [isEventoModalOpen, setEventoModalOpen] = useState(false);
  const [isVendaModalOpen, setVendaModalOpen] = useState(false);
  const [precosCache, setPrecosCache] = useState<Record<string, number>>({});

  const [showVendaConfirm, setShowVendaConfirm] = useState(false);
  const [formAporte, setFormAporte] = useState<AporteFormState>({ ticker: '', data: todayIsoDate(), tipo: 'Ação', quantidade: '', valorUnitario: '', userId: currentUser?.uid || '' });
  const [formEvento, setFormEvento] = useState<EventoFormState>({ ticker: '', data: todayIsoDate(), tipo: 'dividendos', valor: '' });
  const [formVenda, setFormVenda] = useState<VendaFormState>({ ticker: '', data: todayIsoDate(), quantidade: '', valor: '', userId: currentUser?.uid || '' });

  useEffect(() => {
     if (formEvento.ticker) {
         let t = formEvento.ticker.toUpperCase();
         setFormEvento(prev => ({...prev, tipo: t.endsWith('11') ? 'rendimento' : 'dividendos'}));
     }
  }, [formEvento.ticker]);

  useEffect(() => {
     if (formAporte.ticker) {
         let t = formAporte.ticker.toUpperCase();
         if(t.endsWith('11')) setFormAporte(prev => ({...prev, tipo: 'FII'}));
         else if (t.match(/[A-Z]{4}[3461]/)) setFormAporte(prev => ({...prev, tipo: 'Ação'}));
     }
  }, [formAporte.ticker]);

  useEffect(() => {
    if (!currentUser || !filters) return;

    const invRepo = new InvestimentosRepository();
    const evtRepo = new EventosInvestimentoRepository();
    const caixRepo = new CaixinhasRepository(filters.users[0] || currentUser.uid);

    const unsubInv = invRepo.listenInvestimentos(filters.users, (data) => setInvestimentos(data));
    const unsubEvt = evtRepo.listenEventos(filters.users, (data) => setEventos(data));
    const unsubCaixas = caixRepo.listenCaixinhas((data) => setCaixinhas(data));
    
    const famRepo = new FamilyRepository(currentUser.uid);
    famRepo.getConnectedMembersDetails().then(m => setMembros(m));

    const fetchPrecos = async () => {
      try {
         const snap = await getDocs(collection(db, 'precos_cache'));
         const cache: Record<string, number> = {};
         snap.forEach(doc => {
            if (doc.data().preco) cache[doc.id] = doc.data().preco;
         });
         setPrecosCache(cache);
      } catch (err) {}
    }
    fetchPrecos();

    return () => {
       unsubInv();
       unsubEvt();
       unsubCaixas();
    }
  }, [currentUser, filters]);

  const {
    carteira,
    totalAplicado,
    patrimonioAtual,
    lucroPrejuizo,
    rendimentos,
    vendas,
    totalRendimentos,
    chartAportesData,
    chartProventosData,
    chartSetoresData,
    chartRentData,
    rankingYoc,
    ativosEmCarteira,
    colors,
  } = buildInvestmentMetrics(investimentos, eventos, precosCache);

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
       toast.success('Aporte registrado com sucesso.');
     } catch(err) {
       console.error(err);
       toast.error('Erro ao salvar aporte.');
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
       toast.success('Rendimento registrado com sucesso.');
     } catch(err) {
       console.error(err);
       toast.error('Erro ao salvar rendimento.');
     }
  };

  const handleNovaVenda = async (e: React.FormEvent) => {
     e.preventDefault();
     if (!formVenda.ticker || !formVenda.quantidade || !formVenda.valor) return;
     
     const qty = parseFloat(formVenda.quantidade);
     
     const item = carteira[formVenda.ticker];
     if (!item || item.qtd < qty) {
        toast.error('Você não tem saldo suficiente para esta venda considerando a custódia atual das famílias selecionadas.');
        return;
     }

     setShowVendaConfirm(true);
  };

  const handleConfirmNovaVenda = async () => {
    if (!formVenda.ticker || !formVenda.quantidade || !formVenda.valor) {
      setShowVendaConfirm(false);
      return;
    }

    const qty = parseFloat(formVenda.quantidade);
    const val = parseFloat(formVenda.valor);

    try {
      const evtRepo = new EventosInvestimentoRepository();
      await evtRepo.addEvento(formVenda.userId || currentUser!.uid, {
        ticker: formVenda.ticker,
        data: formVenda.data,
        tipo: 'venda',
        quantidade: qty,
        valor: val,
      });

      const recRepo = new ReceitasRepository(currentUser!.uid);
      await recRepo.addReceita({
        descricao: `Venda ${formVenda.ticker}`,
        valor: val,
        data: formVenda.data,
        categoriaId: 'investimentos',
        categoria: 'investimentos',
        recebido: true,
      });

      setShowVendaConfirm(false);
      setVendaModalOpen(false);
      setFormVenda((prev) => ({ ...prev, ticker: '', quantidade: '', valor: '' }));
      toast.success('Venda quitada e lançada no fluxo de caixa.');
    } catch (err) {
      console.error(err);
      toast.error('Erro ao registrar venda.');
    }
  };

  // Formatter for tooltips
  const currencyFormatter = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
  const percentageFormatter = (value: number) => `${value.toFixed(2)}%`;
  const normalizeTooltipValue = (value: number | string | ReadonlyArray<string | number> | undefined) =>
    Array.isArray(value) ? value[0] : value;

  return (
    <div className="animate-fade-in space-y-6">
      
      {/* FILTROS TOP VIA PORTAL */}
      {document.getElementById('header-filters-portal') && createPortal(
         <div className="bg-white/15 border border-white/10 p-2 sm:p-2.5 rounded-[20px] shadow-sm w-full md:w-auto">
           <DashboardFilters onFilterChange={setFilters} />
         </div>,
         document.getElementById('header-filters-portal')!
      )}

      <section id="tour-investimentos-guide" className="bg-white p-6 rounded-[28px] shadow-sm border border-slate-100 lg:p-7">
        <div className="flex flex-col xl:flex-row items-start xl:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <span className="inline-flex px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-blue-50 text-blue-700">
              Guia rápido dos investimentos
            </span>
            <h2 className="text-2xl lg:text-3xl font-black text-slate-800 mt-3">
              Separe operação, carteira e evolução patrimonial com mais clareza.
            </h2>
            <p className="text-sm lg:text-base text-slate-500 mt-3">
              A tela de investimentos foi organizada para distinguir melhor aportes, eventos, vendas e visão consolidada da carteira, sem misturar decisões diferentes na mesma área.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 xl:max-w-3xl w-full">
            {[
              { step: '1', title: 'Navegue por abas', text: 'Cada frente da carteira fica em uma área específica.' },
              { step: '2', title: 'Registre a operação', text: 'Aporte, rendimento ou venda entram no contexto correto.' },
              { step: '3', title: 'Leia o patrimônio', text: 'A evolução aparece depois da parte operacional.' },
            ].map((item) => (
              <article key={item.step} className="rounded-[22px] border border-slate-100 bg-slate-50 p-4">
                <div className="w-9 h-9 rounded-2xl bg-slate-900 text-white flex items-center justify-center text-sm font-black mb-3">
                  {item.step}
                </div>
                <h3 className="text-sm font-black text-slate-800">{item.title}</h3>
                <p className="text-xs text-slate-500 mt-2 leading-relaxed">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <nav id="tour-investimentos-tabs" className="flex flex-wrap gap-2 p-1 bg-slate-100/50 rounded-xl w-fit mb-6" aria-label="Abas de investimentos" role="tablist">
        <button id="tab-aportes-trigger" role="tab" aria-selected={activeTab === 'aportes'} aria-controls="tab-aportes" className={`btn-tab px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'aportes' ? 'active bg-white text-blue-700 shadow-sm font-bold border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`} onClick={() => setActiveTab('aportes')}>Aportes</button>
        <button id="tab-carteira-trigger" role="tab" aria-selected={activeTab === 'carteira'} aria-controls="tab-carteira" className={`btn-tab px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'carteira' ? 'active bg-white text-blue-700 shadow-sm font-bold border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`} onClick={() => setActiveTab('carteira')}>Carteira</button>
        <button id="tab-eventos-trigger" role="tab" aria-selected={activeTab === 'eventos'} aria-controls="tab-eventos" className={`btn-tab px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'eventos' ? 'active bg-white text-blue-700 shadow-sm font-bold border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`} onClick={() => setActiveTab('eventos')}>Rendimentos</button>
        <button id="tab-vendas-trigger" role="tab" aria-selected={activeTab === 'vendas'} aria-controls="tab-vendas" className={`btn-tab px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'vendas' ? 'active bg-white text-blue-700 shadow-sm font-bold border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`} onClick={() => setActiveTab('vendas')}>Vendas</button>
        <button id="tab-evolucao-trigger" role="tab" aria-selected={activeTab === 'evolucao'} aria-controls="tab-evolucao" className={`btn-tab px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeTab === 'evolucao' ? 'active bg-white text-blue-700 shadow-sm font-bold border-b-2 border-blue-600' : 'text-slate-500 hover:text-slate-700 hover:bg-white/50'}`} onClick={() => setActiveTab('evolucao')}>Evolução</button>
      </nav>

      <div id="investimentos-sections" className="mt-6">
        
        <section id="tab-aportes" role="tabpanel" aria-labelledby="tab-aportes-trigger" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'aportes' ? 'active' : 'hidden'}`}>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-blue-500">
              <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Total Aplicado</p>
              <h3 className="text-xl font-black text-gray-800">R$ {totalAplicado.toFixed(2)}</h3>
            </div>
            <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-green-500">
              <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Proventos do Período</p>
              <h3 className="text-xl font-black text-gray-800">R$ {totalRendimentos.toFixed(2)}</h3>
            </div>
            <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-orange-500">
              <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Meta de Aportes</p>
              <h3 className="text-xl font-black text-gray-800">0%</h3>
            </div>
          </div>

          <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase">Histórico de Aportes</h3>
              <button onClick={() => setAporteModalOpen(true)} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-xl shadow-lg shadow-blue-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
                <i className="fas fa-plus"></i> Novo Aporte
              </button>
            </div>
            <div className="overflow-x-auto table-responsive">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Ativo</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Qtd</th>
                    <th className="px-4 py-3">Unit.</th>
                    <th className="px-4 py-3">Total</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                   {investimentos.map(inv => (
                      <tr key={inv.id}>
                         <td className="px-4 py-3">{inv.data}</td>
                         <td className="px-4 py-3 font-bold text-blue-600">{inv.ticker}</td>
                         <td className="px-4 py-3">{inv.tipo}</td>
                         <td className="px-4 py-3">{inv.quantidade}</td>
                         <td className="px-4 py-3">R$ {Number(inv.valorUnitario).toFixed(2)}</td>
                         <td className="px-4 py-3">R$ {Number(inv.valorTotal).toFixed(2)}</td>
                         <td className="px-4 py-3 text-right">
                           <button className="text-gray-400 hover:text-red-500 p-2"><i className="fas fa-trash"></i></button>
                         </td>
                      </tr>
                   ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* CARTEIRA */}
        <section id="tab-carteira" role="tabpanel" aria-labelledby="tab-carteira-trigger" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'carteira' ? 'active' : 'hidden'}`}>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-4 lg:grid-cols-4">
              <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-blue-600">
                <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Patrimônio Atual</p>
                <h3 className="text-xl font-black text-gray-800">R$ {patrimonioAtual.toFixed(2)}</h3>
                <p className={`text-[10px] font-bold mt-1 ${lucroPrejuizo >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                  P/L: R$ {lucroPrejuizo.toFixed(2)}
                </p>
              </div>
              <div className="bg-white p-5 rounded-2xl shadow-sm border-l-4 border-slate-500">
                <p className="text-gray-400 text-[10px] font-bold uppercase mb-1">Custo de Aquisição</p>
                <h3 className="text-xl font-black text-gray-800">R$ {totalAplicado.toFixed(2)}</h3>
              </div>
           </div>
           
           <div className="space-y-6">
             {/* DINHEIRO SEGURO (Renda Fixa) */}
             <div className="card bg-white p-5 md:p-8 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-100/40 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/2"></div>
                <h3 className="font-black text-slate-800 text-lg tracking-tight mb-6 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-shield-halved shadow-sm"></i>
                  </div>
                  Dinheiro Seguro (Renda Fixa)
                </h3>
                <div className="overflow-x-auto table-responsive">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-100 uppercase text-[9px] font-black">
                        <th className="px-4 py-3">Ativo/Conta</th>
                        <th className="px-4 py-3">Qtd/Indexador</th>
                        <th className="px-4 py-3">Preço Atual</th>
                        <th className="px-4 py-3">Custo Aportado</th>
                        <th className="px-4 py-3">Rendimento Acum.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {Object.entries(carteira).filter(([_, item]) => item.qtd > 0.001 && item.tipo === 'Renda Fixa').map(([ticker, item]) => {
                         return (
                            <tr key={ticker} className="hover:bg-slate-50 text-xs transition-colors group">
                               <td className="px-4 py-3 font-bold text-slate-800">
                                  {ticker}
                               </td>
                               <td className="px-4 py-3 font-mono">{(item.qtd).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}</td>
                               <td className="px-4 py-3 font-bold text-emerald-600">{item.precoAtual ? `R$ ${item.precoAtual.toFixed(2)}` : '...'}</td>
                               <td className="px-4 py-3 font-bold text-slate-700">R$ {item.custoTotal.toFixed(2)}</td>
                               <td className="px-4 py-3 text-emerald-600 font-bold">+R$ {item.dividendos.toFixed(2)}</td>
                            </tr>
                         )
                      })}
                      {Object.keys(carteira).filter(k => carteira[k].qtd > 0.001 && carteira[k].tipo === 'Renda Fixa').length === 0 && (
                         <tr>
                            <td colSpan={5} className="px-4 py-8 text-center text-slate-400 italic font-bold">Ainda não há dinheiro seguro guardado.</td>
                         </tr>
                      )}
                    </tbody>
                  </table>
                </div>
             </div>

             {/* DINHEIRO COM RISCO */}
             <div className="card bg-white p-5 md:p-8 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-100/40 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/2"></div>
                <h3 className="font-black text-slate-800 text-lg tracking-tight mb-6 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                    <i className="fa-solid fa-arrow-trend-up shadow-sm"></i>
                  </div>
                  Dinheiro com Risco (Variável)
                </h3>
                <div className="overflow-x-auto table-responsive">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-slate-400 border-b border-slate-100 uppercase text-[9px] font-black">
                        <th className="px-4 py-3">Ativo</th>
                        <th className="px-4 py-3">Qtd. Cotas</th>
                        <th className="px-4 py-3">Preço Médio</th>
                        <th className="px-4 py-3">Preço Atual</th>
                        <th className="px-4 py-3">Custo Aportado</th>
                        <th className="px-4 py-3">Proventos</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {Object.entries(carteira).filter(([_, item]) => item.qtd > 0.001 && item.tipo !== 'Renda Fixa').map(([ticker, item]) => {
                         return (
                            <tr key={ticker} className="hover:bg-slate-50 text-xs transition-colors group">
                               <td className="px-4 py-3 font-bold text-slate-800">
                                  {ticker}
                                  <span className="block text-[9px] font-bold text-slate-400 mt-0.5">{item.tipo}</span>
                               </td>
                               <td className="px-4 py-3 font-mono">{Number(item.qtd).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}</td>
                               <td className="px-4 py-3 text-slate-500">R$ {(item.custoTotal / item.qtd).toFixed(2)}</td>
                               <td className="px-4 py-3 font-bold text-blue-600">{item.precoAtual ? `R$ ${item.precoAtual.toFixed(2)}` : '...'}</td>
                               <td className="px-4 py-3 font-bold text-slate-700">R$ {item.custoTotal.toFixed(2)}</td>
                               <td className="px-4 py-3 text-emerald-600 font-bold">{item.dividendos > 0 ? `+R$ ${item.dividendos.toFixed(2)}` : '-'}</td>
                            </tr>
                         )
                      })}
                      {Object.keys(carteira).filter(k => carteira[k].qtd > 0.001 && carteira[k].tipo !== 'Renda Fixa').length === 0 && (
                         <tr>
                            <td colSpan={6} className="px-4 py-8 text-center text-slate-400 italic font-bold">Ainda não há dinheiro em risco investido.</td>
                         </tr>
                      )}
                    </tbody>
                  </table>
                </div>
             </div>

             {/* NOSSAS METAS (CAIXINHAS) */}
             {caixinhas.length > 0 && (
               <div className="card bg-white p-5 md:p-8 rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden mt-6">
                  <div className="absolute top-0 right-0 w-32 h-32 bg-blue-100/40 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/2"></div>
                  <h3 className="font-black text-slate-800 text-lg tracking-tight mb-6 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <i className="fa-solid fa-bullseye shadow-sm"></i>
                    </div>
                    Nossas Metas (Caixinhas)
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {caixinhas.map(caix => {
                      const perc = caix.valorMeta > 0 ? Math.min((caix.valorAtual / caix.valorMeta) * 100, 100) : 0;
                      return (
                        <div key={caix.id} className="relative flex flex-col p-5 bg-slate-50 border border-slate-100 rounded-2xl">
                          <div className="flex items-center gap-3 mb-4">
                            <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-sm text-white text-lg" style={{ backgroundColor: caix.cor }}>
                              <i className={`fas ${caix.icone}`}></i>
                            </div>
                            <div>
                              <h4 className="font-bold text-slate-800 text-base">{caix.titulo}</h4>
                              <p className="text-xs text-slate-500 font-bold max-w-[150px] truncate">
                                Meta: R$ {caix.valorMeta.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                              </p>
                            </div>
                          </div>
                          
                          <div className="mt-auto">
                            <div className="flex justify-between items-end mb-2">
                              <span className="text-xl font-black text-slate-800">R$ {caix.valorAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</span>
                              <span className="text-xs font-bold text-blue-600">{perc.toFixed(1)}%</span>
                            </div>
                            <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                              <div className="h-full rounded-full transition-all duration-1000 ease-out" style={{ width: `${perc}%`, backgroundColor: caix.cor }}></div>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
               </div>
             )}

           </div>
        </section>

        {/* RENDIMENTOS */}
        <section id="tab-eventos" role="tabpanel" aria-labelledby="tab-eventos-trigger" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'eventos' ? 'active' : 'hidden'}`}>
            <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase">Histórico de Proventos</h3>
              <button onClick={() => setEventoModalOpen(true)} className="bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-xl shadow-lg shadow-green-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
                <i className="fas fa-hand-holding-dollar"></i> Novo Rendimento
              </button>
            </div>
            <div className="overflow-x-auto table-responsive">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                    <th className="px-4 py-3">Data</th>
                    <th className="px-4 py-3">Ativo</th>
                    <th className="px-4 py-3">Tipo</th>
                    <th className="px-4 py-3">Valor Líquido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                    {rendimentos.map(evt => (
                        <tr key={evt.id}>
                            <td className="px-4 py-3">{evt.data}</td>
                            <td className="px-4 py-3 font-bold text-blue-600">{evt.ticker}</td>
                            <td className="px-4 py-3 uppercase">{evt.tipo}</td>
                            <td className="px-4 py-3 text-emerald-600 font-bold">R$ {Number(evt.valor).toFixed(2)}</td>
                        </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* VENDAS */}
        <section id="tab-vendas" role="tabpanel" aria-labelledby="tab-vendas-trigger" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'vendas' ? 'active' : 'hidden'}`}>
            <div className="card bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase">Histórico de Saídas</h3>
              <button onClick={() => setVendaModalOpen(true)} className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-xl shadow-lg shadow-red-100 transition-all transform hover:scale-[1.02] flex items-center gap-2 whitespace-nowrap text-xs">
                <i className="fas fa-money-bill-wave"></i> Nova Venda
              </button>
            </div>
            <div className="overflow-x-auto table-responsive">
               <table className="w-full text-left text-xs">
                  <thead>
                     <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                     <th className="px-4 py-3">Data</th>
                     <th className="px-4 py-3">Ativo</th>
                     <th className="px-4 py-3">Valor Total</th>
                     </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-50">
                      {vendas.map(evt => (
                        <tr key={evt.id}>
                            <td className="px-4 py-3">{evt.data}</td>
                            <td className="px-4 py-3 font-bold text-blue-600">{evt.ticker}</td>
                            <td className="px-4 py-3 text-red-600 font-bold">R$ {Number(evt.valor).toFixed(2)}</td>
                        </tr>
                    ))}
                  </tbody>
               </table>
            </div>
          </div>
        </section>
        
        {/* EVOLUCAO */}
        <section id="tab-evolucao" role="tabpanel" aria-labelledby="tab-evolucao-trigger" className={`tab-content animate-fade-in space-y-6 ${activeTab === 'evolucao' ? 'active' : 'hidden'}`}>
           <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Patrimônio vs Aportes */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm h-80 flex flex-col">
                 <h3 className="font-bold text-slate-700 text-xs uppercase mb-4">Patrimônio vs Aportes</h3>
                 <div className="flex-1 w-full min-h-0">
                    {activeTab === 'evolucao' && (
                    <ResponsiveContainer width="100%" height="100%">
                       <AreaChart data={chartAportesData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                         <defs>
                           <linearGradient id="colorAporte" x1="0" y1="0" x2="0" y2="1">
                             <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                             <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                           </linearGradient>
                         </defs>
                         <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                         <XAxis dataKey="name" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                         <YAxis tick={{fontSize: 10}} tickLine={false} axisLine={false} tickFormatter={(val) => val >= 1000 ? `${(val/1000)}k` : val} />
                         <RechartsTooltip formatter={(value: number | string | ReadonlyArray<string | number> | undefined) => [currencyFormatter(Number(normalizeTooltipValue(value)) || 0), 'Total Aportado']} labelStyle={{fontSize: 12, fontWeight: 'bold'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                         <Legend wrapperStyle={{fontSize: '11px', marginTop: '10px'}} />
                         <Area type="monotone" dataKey="Total Aportado" stroke="#3b82f6" strokeWidth={2} fillOpacity={1} fill="url(#colorAporte)" />
                       </AreaChart>
                    </ResponsiveContainer>
                    )}
                 </div>
              </div>

              {/* Renda Passiva Mensal */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm h-80 flex flex-col">
                 <h3 className="font-bold text-slate-700 text-xs uppercase mb-4">Renda Passiva Mensal</h3>
                 <div className="flex-1 w-full min-h-0">
                    {activeTab === 'evolucao' && (
                    <ResponsiveContainer width="100%" height="100%">
                       <BarChart data={chartProventosData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                         <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                         <XAxis dataKey="name" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                         <YAxis tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                         <RechartsTooltip formatter={(value: number | string | ReadonlyArray<string | number> | undefined) => [currencyFormatter(Number(normalizeTooltipValue(value)) || 0), 'Proventos']} cursor={{fill: '#f1f5f9'}} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                         <Legend wrapperStyle={{fontSize: '11px', marginTop: '10px'}} />
                         <Bar dataKey="Proventos" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={40} />
                       </BarChart>
                    </ResponsiveContainer>
                    )}
                 </div>
              </div>

              {/* Distribuição por Setor/Classe */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm h-80 flex flex-col">
                 <h3 className="font-bold text-slate-700 text-xs uppercase mb-4">Distribuição Por Setor/Classe</h3>
                 <div className="flex-1 w-full min-h-0">
                    {activeTab === 'evolucao' && (
                    <ResponsiveContainer width="100%" height="100%">
                       <PieChart>
                         <Pie data={chartSetoresData} innerRadius={60} outerRadius={90} paddingAngle={2} dataKey="value" stroke="none">
                            {chartSetoresData.map((_, index) => (
                               <Cell key={`cell-${index}`} fill={colors[index % colors.length]} />
                            ))}
                         </Pie>
                         <RechartsTooltip formatter={(value: number | string | ReadonlyArray<string | number> | undefined) => currencyFormatter(Number(normalizeTooltipValue(value)) || 0)} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                         <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{fontSize: '10px'}} />
                       </PieChart>
                    </ResponsiveContainer>
                    )}
                 </div>
              </div>

              {/* Rentabilidade Acumulada */}
              <div className="bg-white p-6 rounded-2xl border border-slate-100 shadow-sm h-80 flex flex-col">
                 <h3 className="font-bold text-slate-700 text-xs uppercase mb-4">Rentabilidade Acumulada (%)</h3>
                 <div className="flex-1 w-full min-h-0">
                    {activeTab === 'evolucao' && (
                    <ResponsiveContainer width="100%" height="100%">
                       <LineChart data={chartRentData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                         <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                         <XAxis dataKey="name" tick={{fontSize: 10}} tickLine={false} axisLine={false} />
                         <YAxis tick={{fontSize: 10}} tickLine={false} axisLine={false} tickFormatter={(val) => `${val}%`} />
                         <RechartsTooltip formatter={(value: number | string | ReadonlyArray<string | number> | undefined) => percentageFormatter(Number(normalizeTooltipValue(value)) || 0)} contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)'}} />
                         <Legend wrapperStyle={{fontSize: '11px', marginTop: '10px'}} />
                         <Line type="monotone" dataKey="Rentabilidade" stroke="#8b5cf6" strokeWidth={2} dot={{r: 3, fill: '#8b5cf6'}} activeDot={{r: 5}} />
                       </LineChart>
                    </ResponsiveContainer>
                    )}
                 </div>
              </div>

           </div>

           {/* Ranking de Pagadores */}
           <div className="card bg-white p-6 rounded-2xl border border-slate-100 shadow-sm mt-6">
              <h3 className="font-bold text-slate-700 text-sm uppercase mb-6 text-blue-800">Ranking de Pagadores (YOC)</h3>
              <div className="overflow-x-auto table-responsive">
                 <table className="w-full text-left text-xs">
                    <thead>
                       <tr className="text-slate-400 border-b border-slate-50 uppercase text-[9px] font-black">
                          <th className="px-4 py-3">Ativo</th>
                          <th className="px-4 py-3">Qtd. Cotas</th>
                          <th className="px-4 py-3">Total Recebido</th>
                          <th className="px-4 py-3">Yield On Cost (YOC)</th>
                          <th className="px-4 py-3">Evolução (12M)</th>
                       </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                       {rankingYoc.map(({ ticker, item, yoc, evolucaoMes }) => (
                          <tr key={ticker} className="hover:bg-slate-50 transition-colors">
                             <td className="px-4 py-3 font-bold text-slate-800">{ticker}</td>
                             <td className="px-4 py-3 font-mono">{Number(item.qtd).toLocaleString('pt-BR', { maximumFractionDigits: 4 })}</td>
                             <td className="px-4 py-3 text-emerald-600 font-bold">{currencyFormatter(item.dividendos)}</td>
                             <td className="px-4 py-3 text-blue-600 font-bold">{yoc.toFixed(2)}%</td>
                             <td className="px-4 py-3 text-slate-400 font-medium">📈 {currencyFormatter(evolucaoMes)}/mês</td>
                          </tr>
                       ))}
                       {rankingYoc.length === 0 && (
                          <tr>
                             <td colSpan={5} className="px-4 py-8 text-center text-slate-400 italic font-bold">Nenhum provento recebido ainda.</td>
                          </tr>
                       )}
                    </tbody>
                 </table>
              </div>
           </div>
        </section>

      </div>
      <InvestmentModals
        isAporteModalOpen={isAporteModalOpen}
        isEventoModalOpen={isEventoModalOpen}
        isVendaModalOpen={isVendaModalOpen}
        showVendaConfirm={showVendaConfirm}
        membros={membros}
        ativosEmCarteira={ativosEmCarteira}
        carteira={carteira}
        formAporte={formAporte}
        formEvento={formEvento}
        formVenda={formVenda}
        setFormAporte={setFormAporte}
        setFormEvento={setFormEvento}
        setFormVenda={setFormVenda}
        onCloseAporte={() => setAporteModalOpen(false)}
        onCloseEvento={() => setEventoModalOpen(false)}
        onCloseVenda={() => setVendaModalOpen(false)}
        onConfirmVendaClose={() => setShowVendaConfirm(false)}
        onAporteSubmit={handleNovoAporte}
        onEventoSubmit={handleNovoEvento}
        onVendaSubmit={handleNovaVenda}
        onVendaConfirm={() => void handleConfirmNovaVenda()}
      />

    </div>
  );
};
