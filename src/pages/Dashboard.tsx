import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ComposedChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { DashboardStatsSkeleton, ChartSkeleton } from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { ReceitasRepository, Receita } from '../services/db/ReceitasRepository';
import { DespesasRepository, Despesa } from '../services/db/DespesasRepository';
import { ConfigRepository, UserConfig } from '../services/db/ConfigRepository';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { CartoesRepository, Cartao } from '../services/db/CartoesRepository';
import { FamilyRepository } from '../services/db/FamilyRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';

// Constantes de Cores
const PIE_COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#EC4899', '#8B5CF6', '#9CA3AF'];
const FAMILY_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const CARD_COLORS = ['#6366f1', '#ec4899', '#14b8a6', '#f97316', '#0ea5e9']; // Variadas

// Componente: Custom Tooltip Premium
const PremiumTooltip = ({ active, payload, label, formatter }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/90 backdrop-blur-md border border-slate-200/50 shadow-xl rounded-2xl p-4 min-w-[150px]">
        {label && <p className="text-slate-500 font-bold text-xs mb-2 uppercase tracking-wide">{label}</p>}
        <div className="space-y-2">
          {payload.map((entry: any, index: number) => (
            <div key={`item-${index}`} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color || entry.fill }}></div>
                <span className="text-sm font-bold text-slate-700">{entry.name}</span>
              </div>
              <span className="text-sm font-black text-slate-900">
                 {formatter ? formatter(entry.value, entry.name, entry) : entry.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }
  return null;
};

// Componente genérico para Cards Superiores
const StatCard = ({ title, amount, target, trend, isPositive, icon, colorClass, borderClass, ringClass }: any) => (
  <div className={`bg-white rounded-[24px] p-6 shadow-sm border ${borderClass} flex flex-col justify-between h-[160px] relative overflow-hidden group hover:shadow-md transition-all duration-300`}>
    <div className={`absolute -right-6 -top-6 w-32 h-32 rounded-full opacity-[0.03] transition-transform duration-500 group-hover:scale-150 ${colorClass}`}></div>
    <div className="flex justify-between items-start z-10 w-full gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-black text-slate-400 mb-1 uppercase tracking-wider">{title}</p>
        <h3 className="text-2xl lg:text-[1.35rem] xl:text-3xl font-black text-slate-800 tracking-tighter truncate" title={amount.toString()}>{amount}</h3>
        {target !== undefined && <p className="text-[10px] font-bold text-slate-400 mt-1">Limite: {target}</p>}
      </div>
      <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center text-white shadow-sm ring-4 ${ringClass} ${colorClass} shrink-0`}>
        <i className={`fa-solid ${icon} text-lg`}></i>
      </div>
    </div>
    
    <div className="z-10 flex items-center gap-2 mt-4">
      {trend && (
        <div className={`px-2 py-1 rounded-lg text-xs font-black ${isPositive ? 'bg-emerald-100/50 text-emerald-600' : 'bg-red-100/50 text-red-600'}`}>
          {isPositive ? <i className="fa-solid fa-arrow-trend-down mr-1.5"></i> : <i className="fa-solid fa-arrow-trend-up mr-1.5"></i>}
          {trend}
        </div>
      )}
      {!trend && <span className="text-xs font-bold text-slate-400">Dados do período selecionado</span>}
    </div>
  </div>
);

const Dashboard = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [receitas, setReceitas] = useState<Receita[]>([]);
  const [todasDespesas, setTodasDespesas] = useState<Despesa[]>([]);
  const [config, setConfig] = useState<UserConfig | null>(null);
  const [filters, setFilters] = useState<FilterState | null>(null);
  const [categorias, setCategorias] = useState<Record<string, CategoriaConfig>>({});
  
  // Novos estados
  const [cartoes, setCartoes] = useState<Record<string, Cartao>>({});
  const [membros, setMembros] = useState<Record<string, string>>({});
  
  useEffect(() => {
    if (!currentUser) return;
    // Carregar membros familiares 1x
    const familyRepo = new FamilyRepository(currentUser.uid);
    familyRepo.getConnectedMembersDetails().then(members => {
       const mapped = members.reduce((acc, m) => ({...acc, [m.uid]: m.name}), {} as Record<string, string>);
       setMembros(mapped);
    }).catch(e => console.error(e));
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !filters) return;
    const receitasRepo = new ReceitasRepository(currentUser.uid);
    const despesasRepo = new DespesasRepository(currentUser.uid);
    const configRepo = new ConfigRepository(currentUser.uid);
    const cartoesRepo = new CartoesRepository(currentUser.uid);

    let start = 'all';
    let end = 'all';
    let startDespesas = 'all';

    // Determinação de datas
    if (filters.month !== 'all') {
       const y = Number(filters.year);
       const m = Number(filters.month) - 1;
       const dataStart = new Date(y, m, 1);
       const dataEnd = new Date(y, m + 1, 0);

       const formatStr = (d: Date) => { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
       start = formatStr(dataStart);
       end = formatStr(dataEnd);
       
       // Para despesas de cartão entrarem na fatura certa, recuamos 1 mês a busca
       const dataStartDesp = new Date(y, m - 1, 1);
       startDespesas = formatStr(dataStartDesp);
    }
    
    if (filters.month === 'all' && filters.year) {
       start = `${filters.year}-01-01`;
       end = `${filters.year}-12-31`;
       startDespesas = start;
    }

    const unsubConf = configRepo.listenConfig((cfg) => setConfig(cfg));
    const unsubCat = AdminRepository.listenCategorias((cats) => setCategorias(cats.reduce((acc, cat) => ({...acc, [cat.id]: cat}), {})));
    
    // Cartoes
    const unsubCartoes = cartoesRepo.listenCartoes((data) => {
       setCartoes(data.reduce((acc, c) => ({...acc, [c.id!]: c}), {}));
    });

    const unsubRec = receitasRepo.listenReceitas(start, end, filters.users, (data) => setReceitas(data));
    const unsubDes = despesasRepo.listenDespesas(startDespesas, end, filters.users, (data) => {
        setTodasDespesas(data);
        setLoading(false);
    });

    return () => {
        unsubConf();
        unsubCat();
        unsubCartoes();
        unsubRec();
        unsubDes();
    };
  }, [currentUser, filters]);

  // =============== PROCESSAMENTO =================
  const despesas = useMemo(() => {
     if (filters?.month === 'all' || !filters) return todasDespesas;
     const ySel = Number(filters.year);
     const mSel = Number(filters.month);
     
     return todasDespesas.filter(d => {
        const [y, m, dia] = d.data.split('-').map(Number);
        let mesComp = m - 1;
        let anoComp = y;

        if (d.formaPagamento === 'cartao_credito' && d.cartaoId && cartoes[d.cartaoId]) {
          const fechamento = cartoes[d.cartaoId].fechamento || 31;
          if (dia >= fechamento) {
            mesComp++;
            if (mesComp > 11) { mesComp = 0; anoComp++; }
          }
        }
        
        return (mesComp === mSel - 1) && (anoComp === ySel);
     });
  }, [todasDespesas, cartoes, filters]);

  // 1. Totais Gerais
  const totalReceitas = receitas.reduce((acc, curr) => acc + curr.valor, 0);
  const totalDespesas = despesas.reduce((acc, curr) => acc + curr.valor, 0);
  const totalPendentes = despesas.filter(d => !d.pago && d.status !== 'pago').reduce((a, b) => a + b.valor, 0);
  const balanco = totalReceitas - totalDespesas;
  
  // 2. Eficiência Financeira (Burn Rate)
  const percentualCusto = totalReceitas > 0 ? Math.min(Math.round((totalDespesas / totalReceitas) * 100), 100) : (totalDespesas > 0 ? 100 : 0);
  const burnRateData = [
     { name: 'Gasto', value: percentualCusto, fill: percentualCusto > 85 ? '#ef4444' : '#3b82f6' },
     { name: 'Restante', value: 100 - percentualCusto, fill: '#f1f5f9' }
  ];

  // 3. Composição de Gastos (Categoria)
  const categoryMap: Record<string, number> = {};
  despesas.forEach(d => {
     const catKey = d.categoriaId || d.categoria || 'sem-categoria';
     const catName = categorias[catKey]?.nome || d.categoria || 'Outros';
     categoryMap[catName] = (categoryMap[catName] || 0) + Number(d.valor);
  });
  const compGastosData = Object.keys(categoryMap).map((key, index) => ({
      name: key,
      value: categoryMap[key],
      color: PIE_COLORS[index % PIE_COLORS.length]
  })).sort((a,b) => b.value - a.value);
  if (compGastosData.length === 0) compGastosData.push({ name: 'Nenhum gasto', value: 1, color: '#f1f5f9' });

  // 4. Participação Familiar
  const famMap: Record<string, number> = {};
  despesas.forEach(d => {
     const nomeDono = membros[d.userId] || 'Outros';
     famMap[nomeDono] = (famMap[nomeDono] || 0) + Number(d.valor);
  });
  const partFamiliarData = Object.keys(famMap).map((key, index) => ({
      name: key,
      value: famMap[key],
      color: FAMILY_COLORS[index % FAMILY_COLORS.length]
  })).sort((a,b) => b.value - a.value);
  if (partFamiliarData.length === 0) partFamiliarData.push({ name: 'Sem dados', value: 1, color: '#f1f5f9' });

  // 5. Análise de Cartões (Saldo Utilizado / Pendente) & 6. Limites
  const usoCartaoMap: Record<string, number> = {};
  despesas.forEach(d => {
     const isCartao = d.formaPagamento === 'cartao_credito';
     // O script original contava no uso de limite tudo que estava 'pendente' ou !pago para cartões
     if (isCartao && d.cartaoId && (!d.pago || d.status === 'pendente')) {
        usoCartaoMap[d.cartaoId] = (usoCartaoMap[d.cartaoId] || 0) + Number(d.valor);
     }
  });

  const cartoesAnaliseData = Object.keys(usoCartaoMap).map((cId, index) => {
      const cartaoInfo = cartoes[cId];
      const nome = cartaoInfo ? cartaoInfo.nome : 'Cartão Existente'; 
      const limite = cartaoInfo ? Number(cartaoInfo.limite) : 0;
      const gasto = usoCartaoMap[cId];
      const porcentagem = limite > 0 ? Math.min((gasto / limite) * 100, 100) : 0;
      return {
          id: cId,
          name: nome,
          valor: gasto,
          limite: limite,
          porcentagem: porcentagem,
          color: CARD_COLORS[index % CARD_COLORS.length]
      };
  }).sort((a,b) => b.valor - a.valor);

  const formatBRL = (val: number) => `R$ ${val.toLocaleString('pt-BR', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

  // 7. Fluxo de Caixa Mensal (Composição temporal)
  const agruparPorMes = filters?.month === 'all';
  const flowMap: { [key: string]: { receitas: number; despesas: number; saldo: number } } = {};
  
  // Preparar os buckets antes para garantir ordem (1 a 12 ou dias)
  if (agruparPorMes) {
      for(let i=1; i<=12; i++) flowMap[String(i).padStart(2,'0')] = { receitas:0, despesas:0, saldo:0 };
  }

  receitas.forEach(r => {
      const keyStr = agruparPorMes ? r.data.split('-')[1] : r.data.split('-')[2];
      if(!flowMap[keyStr]) flowMap[keyStr] = { receitas: 0, despesas: 0, saldo: 0 };
      flowMap[keyStr].receitas += Number(r.valor);
  });
  despesas.forEach(d => {
      const keyStr = agruparPorMes ? d.data.split('-')[1] : d.data.split('-')[2];
      if(!flowMap[keyStr]) flowMap[keyStr] = { receitas: 0, despesas: 0, saldo: 0 };
      flowMap[keyStr].despesas += Number(d.valor);
  });

  const fluxoData = Object.keys(flowMap).sort().map(k => {
      let legend = k;
      if (agruparPorMes) {
          const mNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
          legend = mNames[Number(k) - 1] || k;
      }
      return {
          name: legend,
          receitas: flowMap[k].receitas,
          despesas: flowMap[k].despesas,
          saldo: flowMap[k].receitas - flowMap[k].despesas
      }
  });


  // 8. Inteligência Financeira (Insight Simples)
  const getInsightMessage = () => {
    if (totalReceitas === 0 && totalDespesas === 0) {
      return { type: 'info', icon: 'fa-lightbulb', text: 'Bem-vindo! Que tal adicionar sua primeira despesa ou receita pelo botão + abaixo?', color: 'blue' };
    }
    if (percentualCusto > 90) {
      return { type: 'alert', icon: 'fa-triangle-exclamation', text: `Atenção: Você já comprometeu ${percentualCusto}% da sua renda este período. Segure os gastos!`, color: 'red' };
    }
    if (totalReceitas > 0 && percentualCusto < 60) {
      return { type: 'success', icon: 'fa-seedling', text: `Excelente! Você está poupando dinheiro. Que tal investir o que sobrar?`, color: 'emerald' };
    }
    const maiorGasto = Object.entries(categoryMap).sort((a, b) => b[1] - a[1])[0];
    if (maiorGasto) {
      return { type: 'info', icon: 'fa-magnifying-glass-chart', text: `Sabia que seu maior gasto este período é com ${maiorGasto[0]} (${formatBRL(maiorGasto[1])})?`, color: 'purple' };
    }
    return { type: 'info', icon: 'fa-thumbs-up', text: 'Tudo sob controle! Suas finanças estão equilibradas.', color: 'blue' };
  };
  const insight = getInsightMessage();


  // Portal de filtros precisa estar SEMPRE montado, mesmo em loading,
  // senão onFilterChange nunca é chamado e os dados nunca carregam.
  const filtersPortal = document.getElementById('header-filters-portal') && createPortal(
    <div className="bg-white/15 border border-white/10 p-2 sm:p-2.5 rounded-[20px] shadow-sm w-full md:w-auto">
      <DashboardFilters onFilterChange={setFilters} />
    </div>,
    document.getElementById('header-filters-portal')!
  );

  if (loading) {
    return (
      <div className="max-w-[1400px] mx-auto space-y-8 p-4">
         {filtersPortal}
         <DashboardStatsSkeleton />
         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2"><ChartSkeleton /></div>
            <div><ChartSkeleton /></div>
         </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500 pb-20">
      
      {/* FILTROS VIA PORTAL NO HEADER GLOBAL */}
      {filtersPortal}

      {/* BANNER INSIGHT IA */}
      <div id="tour-assistente" className={`bg-${insight.color}-50 border border-${insight.color}-100 rounded-2xl p-4 sm:p-5 flex gap-4 items-start sm:items-center shadow-sm`}>
         <div className={`w-10 h-10 rounded-full bg-${insight.color}-100 text-${insight.color}-600 flex items-center justify-center shrink-0`}>
            <i className={`fa-solid ${insight.icon} text-lg`}></i>
         </div>
         <div className="flex-1">
            <h4 className={`text-sm font-black text-${insight.color}-800 mb-0.5`}>Assistente de Finanças</h4>
            <p className={`text-sm font-medium text-${insight.color}-700 leading-snug`}>{insight.text}</p>
         </div>
      </div>

      {/* CARDS STATS */}
      <div id="tour-cards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Receitas no Período" 
          amount={formatBRL(totalReceitas)} 
          isPositive={true} 
          icon="fa-wallet" 
          colorClass="bg-emerald-500" 
          borderClass="border-l-4 border-l-emerald-500 border-y-slate-100 border-r-slate-100"
          ringClass="ring-emerald-500/20"
        />
        <StatCard 
          title="Despesas no Período" 
          amount={formatBRL(totalDespesas)} 
          target={config?.metaGlobalGastos ? formatBRL(config.metaGlobalGastos) : undefined}
          isPositive={config?.metaGlobalGastos ? totalDespesas <= config.metaGlobalGastos : totalDespesas < totalReceitas} 
          icon="fa-receipt" 
          colorClass="bg-red-500" 
          borderClass="border-l-4 border-l-red-500 border-y-slate-100 border-r-slate-100"
          ringClass="ring-red-500/20"
        />
        <StatCard 
          title="Saldo Atual (Livre)" 
          amount={formatBRL(balanco)} 
          isPositive={balanco >= 0} 
          icon="fa-building-columns" 
          colorClass="bg-blue-500" 
          borderClass="border-l-4 border-l-blue-500 border-y-slate-100 border-r-slate-100"
          ringClass="ring-blue-500/20"
        />
        <StatCard 
          title="Faturas (Pendentes)" 
          amount={formatBRL(totalPendentes)} 
          isPositive={totalPendentes === 0} 
          icon="fa-credit-card" 
          colorClass="bg-orange-500" 
          borderClass="border-l-4 border-l-orange-500 border-y-slate-100 border-r-slate-100"
          ringClass="ring-orange-500/20"
        />
      </div>

      {/* GRID GRÁFICOS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        
        {/* GRÁFICO 1: FLUXO DE CAIXA MENSAL */}
        <div id="tour-chart-fluxo" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-2 flex flex-col min-h-[420px] relative overflow-hidden backdrop-blur-md hover:shadow-lg transition-shadow">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-100/40 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/2"></div>
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                 <i className="fa-solid fa-chart-line"></i>
              </div>
              Fluxo de Caixa Mensal
            </h2>
          </div>
          
          <div className="flex-1 w-full min-h-[300px] mt-4">
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={fluxoData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                   <linearGradient id="colorSaldo" x1="0" y1="0" x2="0" y2="1">
                     <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4}/>
                     <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05}/>
                   </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 13, fontWeight: 700}} dy={15} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 13, fontWeight: 700}} tickFormatter={(value) => `R$ ${value}`} />
                <RechartsTooltip content={<PremiumTooltip formatter={(val: number) => formatBRL(val)} />} cursor={{fill: '#f8fafc'}} />
                <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px', fontWeight: 800, fontSize: '13px' }} />
                
                <Bar dataKey="receitas" name="Receitas" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={30} />
                <Bar dataKey="despesas" name="Despesas" fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={30} />
                <Line type="monotone" dataKey="saldo" name="Saldo" stroke="#3b82f6" strokeWidth={4} activeDot={{ r: 8, strokeWidth: 0, fill: '#3b82f6' }} dot={{r: 4, strokeWidth:2, fill: '#fff'}} />
                {/* Opcional: <Area type="monotone" dataKey="saldo" fill="url(#colorSaldo)" stroke="none" /> */}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* GRÁFICO 2: EFICIÊNCIA FINANCEIRA (BURN RATE) */}
        <div id="tour-chart-burnrate" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 flex flex-col items-center justify-center min-h-[420px] backdrop-blur-md relative hover:shadow-lg transition-shadow">
          <h2 className="text-xl font-black text-slate-800 tracking-tight w-full text-left flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                 <i className="fa-solid fa-fire"></i>
              </div>
              Eficiência Financeira
          </h2>
          <div className="flex-1 w-full relative flex justify-center items-center mt-6 h-[240px]">
            <ResponsiveContainer width="100%" height={240} className="mx-auto aspect-square">
              <PieChart>
                <Pie
                  data={burnRateData}
                  cx="50%" cy="50%"
                  innerRadius={80} outerRadius={110}
                  startAngle={90} endAngle={-270}
                  dataKey="value"
                  stroke="none"
                  cornerRadius={10}
                >
                  {burnRateData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.fill} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
               <span className={`text-5xl font-black tracking-tighter ${percentualCusto > 85 ? 'text-red-500' : 'text-slate-800'}`}>
                 {percentualCusto}%
               </span>
               <p className="text-[11px] text-slate-400 font-bold uppercase tracking-widest mt-1">Gasto / Renda</p>
            </div>
          </div>
          <p className="text-center text-xs text-slate-500 font-bold mt-8 bg-slate-50 p-4 rounded-2xl">
            Proporção do quanto da sua receita está a ser consumida pelas despesas atuais.
          </p>
        </div>

        {/* GRÁFICO 3: COMPOSIÇÃO DE GASTOS */}
        <div id="tour-chart-composicao" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-1 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
          <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                 <i className="fa-solid fa-shapes"></i>
              </div>
              Composição de Gastos
          </h2>
          <div className="flex-1 relative mt-4">
            {/* DESKTOP PIE CHART */}
            <div className="hidden md:flex justify-center items-center h-full relative">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={compGastosData}
                    cx="50%" cy="50%"
                    innerRadius={70} outerRadius={95}
                    paddingAngle={5}
                    dataKey="value" stroke="none" cornerRadius={6}
                  >
                    {compGastosData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                  </Pie>
                  <RechartsTooltip content={<PremiumTooltip formatter={(val: number) => formatBRL(val)} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                 <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Total</span>
                 <span className="text-lg font-black text-slate-800 max-w-[100px] truncate" title={formatBRL(totalDespesas)}>{totalDespesas >= 1000 ? `R$ ${(totalDespesas/1000).toLocaleString('pt-BR', {maximumFractionDigits:1})}k` : formatBRL(totalDespesas)}</span>
              </div>
            </div>

            {/* MOBILE LINEAR BARS */}
            <div className="md:hidden flex flex-col gap-4 mt-2">
              {compGastosData.slice(0, 5).map((item, idx) => {
                const percent = totalDespesas > 0 ? (item.value / totalDespesas) * 100 : 0;
                return (
                  <div key={`mob-comp-${idx}`} className="flex flex-col gap-1.5">
                    <div className="flex justify-between items-end">
                      <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                         <span className="w-2.5 h-2.5 rounded-full" style={{backgroundColor: item.color}}></span>
                         {item.name}
                      </span>
                      <span className="text-xs font-black text-slate-800">{formatBRL(item.value)}</span>
                    </div>
                    <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden flex">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${percent}%`, backgroundColor: item.color }}></div>
                    </div>
                  </div>
                );
              })}
              {compGastosData.length > 5 && (
                <div className="text-center mt-2 pb-2">
                  <span className="text-xs font-bold text-slate-400">+ {compGastosData.length - 5} outras categorias</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* COMPONENTE 4: USO DO LIMITE DE CARTÕES */}
        <div id="tour-chart-uso-limite" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-1 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
          <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                 <i className="fa-solid fa-credit-card"></i>
              </div>
              Uso de Cartões
          </h2>
          <div className="flex-1 overflow-y-auto space-y-5 pr-2 styled-scrollbar">
            {cartoesAnaliseData.length === 0 ? (
               <div className="flex flex-col items-center justify-center h-full text-slate-400">
                  <i className="fa-regular fa-credit-card text-4xl mb-3 opacity-20"></i>
                  <p className="text-sm font-bold">Nenhum gasto pendente</p>
               </div>
            ) : (
               cartoesAnaliseData.map((item, idx) => {
                 const alert = item.porcentagem >= 80;
                 return (
                   <div key={item.id || idx} className="bg-slate-50 rounded-2xl p-4 border border-slate-100 hover:border-slate-200 transition-colors">
                     <div className="flex justify-between items-center mb-3">
                       <span className={`text-sm font-black ${alert ? 'text-red-500' : 'text-slate-700'} truncate mr-2`}>
                         {item.name} {alert && <i className="fa-solid fa-triangle-exclamation ml-1 text-xs"></i>}
                       </span>
                       <span className={`text-xs whitespace-nowrap ${alert ? 'text-red-600 font-black' : 'text-slate-500 font-bold'}`}>
                         {formatBRL(item.valor)} / {formatBRL(item.limite)}
                       </span>
                     </div>
                     <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden flex">
                       <div className={`${alert ? 'bg-red-500' : 'bg-blue-500'} h-full rounded-full transition-all duration-700`} style={{ width: `${item.porcentagem}%` }}></div>
                     </div>
                     {alert && <p className="text-[10px] text-red-500 mt-2 font-bold bg-red-50 px-2 py-1 rounded inline-block">Atenção: Limite próximo do fim ({item.porcentagem.toFixed(0)}%)</p>}
                   </div>
                 )
               })
            )}
          </div>
        </div>

        {/* GRÁFICO 5: PARTICIPAÇÃO FAMILIAR */}
        <div id="tour-chart-familiar" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-1 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
          <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                 <i className="fa-solid fa-users"></i>
              </div>
              Participação Familiar
          </h2>
          <div className="flex-1 w-full mt-4">
             <ResponsiveContainer width="100%" height={220}>
               <PieChart>
                 <Pie
                    data={partFamiliarData}
                    cx="50%" cy="50%"
                    outerRadius={100}
                    dataKey="value" stroke="#fff" strokeWidth={3}
                 >
                   {partFamiliarData.map((entry, index) => (<Cell key={`cell-${index}`} fill={entry.color} />))}
                 </Pie>
                 <RechartsTooltip content={<PremiumTooltip formatter={(val: number) => formatBRL(val)} />} />
                 <Legend iconType="circle" wrapperStyle={{ fontWeight: 800, fontSize: '13px' }} />
               </PieChart>
             </ResponsiveContainer>
          </div>
        </div>

        {/* GRÁFICO 6: ANÁLISE DE CARTÕES DE CRÉDITO */}
        <div id="tour-chart-analise" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-3 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
           <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                 <div className="w-10 h-10 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
                     <i className="fa-solid fa-money-check-dollar"></i>
                 </div>
                 Análise de Cartões de Crédito (Pendentes)
              </h2>
           </div>
           
           <div className="flex-1 w-full mt-4">
              <ResponsiveContainer width="100%" height={300}>
                 <BarChart data={cartoesAnaliseData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                   <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                   <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 13, fontWeight: 700}} dy={10} />
                   <YAxis axisLine={false} tickLine={false} tick={{fill: '#64748b', fontSize: 13, fontWeight: 700}} tickFormatter={(val) => val >= 1000 ? `R$ ${(val/1000)}k` : `R$ ${val}`} />
                   <RechartsTooltip content={<PremiumTooltip formatter={(val: number) => formatBRL(val)} />} cursor={{fill: '#f8fafc'}} />
                   <Bar dataKey="valor" name="Limite Utilizado" radius={[6, 6, 0, 0]} maxBarSize={60}>
                      {cartoesAnaliseData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                   </Bar>
                 </BarChart>
              </ResponsiveContainer>
           </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;

