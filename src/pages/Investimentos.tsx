import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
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

  const [formAporte, setFormAporte] = useState({ ticker: '', data: todayIsoDate(), tipo: 'Ação', quantidade: '', valorUnitario: '', userId: currentUser?.uid || '' });
  const [formEvento, setFormEvento] = useState({ ticker: '', data: todayIsoDate(), tipo: 'dividendos', valor: '' });
  const [formVenda, setFormVenda] = useState({ ticker: '', data: todayIsoDate(), quantidade: '', valor: '', userId: currentUser?.uid || '' });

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

  // Derive computations
  interface CarteiraItem {
    qtd: number;
    custoTotal: number;
    dividendos: number;
    precoAtual: number;
    tipo: string;
  }
  
  const carteira = investimentos.reduce((acc, inv) => {
    if (!acc[inv.ticker]) acc[inv.ticker] = { qtd: 0, custoTotal: 0, dividendos: 0, precoAtual: precosCache[inv.ticker] || 0, tipo: inv.tipo };
    acc[inv.ticker].qtd += inv.quantidade;
    acc[inv.ticker].custoTotal += inv.valorTotal;
    return acc;
  }, {} as Record<string, CarteiraItem>);

  eventos.forEach(evt => {
    const item = carteira[evt.ticker];
    if (!item) return;
    if (evt.tipo === 'venda' || evt.tipo === 'resgate') {
      const prop = evt.quantidade && item.qtd > 0 ? evt.quantidade / item.qtd : (item.custoTotal > 0 ? evt.valor / item.custoTotal : 0);
      item.custoTotal -= item.custoTotal * prop;
      item.qtd -= evt.quantidade || 0;
      if (item.qtd < 0) item.qtd = 0;
      if (item.custoTotal < 0) item.custoTotal = 0;
    } else if (['dividendos', 'jcp', 'rendimento'].includes(evt.tipo)) {
      item.dividendos += evt.valor - (evt.impostoRetido || 0);
    }
  });

  const totalAplicado = Object.values(carteira).reduce((sum, item) => sum + item.custoTotal, 0);
  const rendimentos = eventos.filter(e => e.tipo !== 'venda' && e.tipo !== 'resgate');
  const vendas = eventos.filter(e => e.tipo === 'venda' || e.tipo === 'resgate');
  const totalRendimentos = rendimentos.reduce((sum, item) => sum + Number(item.valor - (item.impostoRetido || 0)), 0);

  // Evolução data
  const mesesMap: Record<string, { aporte: number, rendimento: number }> = {};
  investimentos.forEach(inv => {
     if(!inv.data) return;
     const mes = inv.data.substring(0, 7);
     if (!mesesMap[mes]) mesesMap[mes] = { aporte: 0, rendimento: 0 };
     mesesMap[mes].aporte += inv.valorTotal;
  });
  rendimentos.forEach(evt => {
     if(!evt.data) return;
     const mes = evt.data.substring(0, 7);
     if (!mesesMap[mes]) mesesMap[mes] = { aporte: 0, rendimento: 0 };
     mesesMap[mes].rendimento += (evt.valor - (evt.impostoRetido || 0));
  });
  
  const labelsEvo = Object.keys(mesesMap).sort().slice(-12);

  // Charts Logic (Legacy Parity)
  let accAporte = 0;
  const mesesAportes = Object.keys(mesesMap).sort();
  const chartAportesData = mesesAportes.map(mes => {
     accAporte += mesesMap[mes].aporte;
     return { name: mes, 'Total Aportado': accAporte };
  });

  const chartProventosData = labelsEvo.map(mes => {
     return { name: mes, Proventos: mesesMap[mes].rendimento };
  });

  const mapSetores: Record<string, string> = {
    ITUB4: 'Financeiro', BBAS3: 'Financeiro', BBDC4: 'Financeiro', SANB11: 'Financeiro',
    VALE3: 'Materiais Básicos', CSNA3: 'Materiais Básicos', GGBR4: 'Materiais Básicos',
    PETR4: 'Energia/Petróleo', PRIO3: 'Energia/Petróleo',
    EGIE3: 'Utilidade Pública', TAEE11: 'Utilidade Pública', TRPL4: 'Utilidade Pública',
    WEGE3: 'Bens Industriais',
    HGLG11: 'FII Logístico', KNRI11: 'FII Híbrido',
    MXRF11: 'FII Papel', HCTR11: 'FII Papel',
    IVVB11: 'Exterior', BOVA11: 'Índice Bovespa',
  };

  const agrupado: Record<string, number> = {};
  Object.entries(carteira).forEach(([ticker, item]) => {
     if (item.qtd <= 0.0001) return;
     const setor = mapSetores[ticker] || item.tipo || 'Outros';
     const valor = item.tipo === 'Renda Fixa' ? item.custoTotal : (item.precoAtual && item.precoAtual > 0 ? item.precoAtual * item.qtd : item.custoTotal);
     agrupado[setor] = (agrupado[setor] || 0) + valor;
  });
  const chartSetoresData = Object.keys(agrupado).map(key => ({ name: key, value: agrupado[key] }));
  const COLORS = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#6366f1', '#ec4899'];

  const chartRentData = [
     { name: 'Jan', Rentabilidade: 0 },
     { name: 'Fev', Rentabilidade: 1.2 },
     { name: 'Mar', Rentabilidade: 0.8 },
     { name: 'Abr', Rentabilidade: 2.5 },
     { name: 'Mai', Rentabilidade: 3.1 },
     { name: 'Jun', Rentabilidade: 4.2 }
  ];

  const rankingYoc = Object.keys(carteira).map(ticker => {
     const item = carteira[ticker];
     const yoc = item.custoTotal > 0 ? (item.dividendos / item.custoTotal) * 100 : 0;
     const evolucaoMes = item.dividendos / 12;
     return { ticker, item, yoc, evolucaoMes };
  }).filter(t => t.item.dividendos > 0).sort((a, b) => b.item.dividendos - a.item.dividendos);

  const ativosEmCarteira = Object.entries(carteira).filter(([_, item]) => item.qtd > 0.0001).map(([ticker]) => ticker);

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
                <h3 className="text-xl font-black text-gray-800">R$ 0,00</h3>
                <p className="text-[10px] font-bold mt-1 text-gray-400">P/L: R$ 0,00</p>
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
                               <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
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

      {/* MODALS */}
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
                     <option value="Ação">Ação (Renda Variável)</option>
                     <option value="BDR">BDR (Renda Variável / Exterior)</option>
                     <option value="ETF">ETF (Renda Variável / Índice)</option>
                     <option value="Renda Fixa">Renda Fixa</option>
                     <option value="FII">Fundo Imobiliário (FII)</option>
                     <option value="Exterior">Exterior (Stocks/REITs)</option>
                     <option value="Criptomoeda">Criptomoeda</option>
                     <option value="Outros">Outros</option>
                  </select>
               </div>
               <div>
                  <label className="block mb-2 text-xs font-bold text-gray-700 uppercase">Membro Proprietário</label>
                  <select required value={formAporte.userId} onChange={e => setFormAporte({...formAporte, userId: e.target.value})} className="w-full p-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-blue-200 outline-none">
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
      )}

    </div>
  );
};
