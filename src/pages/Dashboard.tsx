import { useState, useEffect } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { DashboardStatsSkeleton, ChartSkeleton } from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { ReceitasRepository, Receita } from '../services/db/ReceitasRepository';
import { DespesasRepository, Despesa } from '../services/db/DespesasRepository';
import { ConfigRepository, UserConfig } from '../services/db/ConfigRepository';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';

// Componente para Cards Analíticos
const StatCard = ({ title, amount, target, trend, isPositive, icon, colorClass }: any) => (
  // ... rest of StatCard remains the same ...
  <div className="bg-white rounded-3xl p-6 shadow-sm border border-slate-100 flex flex-col justify-between h-[160px] relative overflow-hidden group">
    <div className={`absolute -right-6 -top-6 w-24 h-24 rounded-full opacity-10 transition-transform group-hover:scale-150 ${colorClass}`}></div>
    <div className="flex justify-between items-start z-10">
      <div>
        <p className="text-sm font-bold text-slate-400 mb-1">{title}</p>
        <h3 className="text-3xl font-black text-slate-800 tracking-tighter">{amount}</h3>
        {target !== undefined && <p className="text-xs font-bold text-slate-400 mt-1">Meta: {target}</p>}
      </div>
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-sm ${colorClass}`}>
        <i className={`fa-solid ${icon} text-lg`}></i>
      </div>
    </div>
    
    <div className="z-10 flex items-center gap-2 mt-4">
      <div className={`px-2 py-1 rounded-md text-xs font-bold ${isPositive ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
        <i className={`fa-solid ${isPositive ? 'fa-arrow-trend-down' : 'fa-arrow-trend-up'} mr-1`}></i>
        {trend}
      </div>
      <span className="text-xs font-bold text-slate-400">vs. mês passado</span>
    </div>
  </div>
);

const Dashboard = () => {
  const { currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [receitas, setReceitas] = useState<Receita[]>([]);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [config, setConfig] = useState<UserConfig | null>(null);
  const [filters, setFilters] = useState<FilterState | null>(null);
  
  useEffect(() => {
    if (!currentUser || !filters) return;
    const receitasRepo = new ReceitasRepository(currentUser.uid);
    const despesasRepo = new DespesasRepository(currentUser.uid);
    const configRepo = new ConfigRepository(currentUser.uid);

    let start = 'all';
    let end = 'all';

    if (filters.month !== 'all') {
       const y = Number(filters.year);
       const m = Number(filters.month) - 1;
       const dataStart = new Date(y, m, 1);
       const dataEnd = new Date(y, m + 1, 0); // Ultimo dia

       const formatStr = (d: Date) => { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
       start = formatStr(dataStart);
       end = formatStr(dataEnd);
    }
    
    if (filters.month === 'all' && filters.year) {
       start = `${filters.year}-01-01`;
       end = `${filters.year}-12-31`;
    }

    const unsubConf = configRepo.listenConfig((cfg) => setConfig(cfg));
    const unsubRec = receitasRepo.listenReceitas(start, end, filters.users, (data) => setReceitas(data));
    const unsubDes = despesasRepo.listenDespesas(start, end, filters.users, (data) => {
        setDespesas(data);
        setLoading(false); // Considerar loaded após despesas
    });

    return () => {
        unsubConf();
        unsubRec();
        unsubDes();
    };
  }, [currentUser, filters]);

  // Calculos Dinâmicos - Totais
  const totalReceitas = receitas.reduce((acc, curr) => acc + curr.valor, 0);
  const totalDespesas = despesas.reduce((acc, curr) => acc + curr.valor, 0);
  const balanco = totalReceitas - totalDespesas;
  
  // Transformação Dinâmica de Despesas para PieChart (Por Categoria)
  const categoryMap: { [key: string]: number } = {};
  despesas.forEach(d => {
     const catName = d.categoria || 'Sem Categoria';
     categoryMap[catName] = (categoryMap[catName] || 0) + Number(d.valor);
  });

  const colors = ['#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ef4444', '#ec4899', '#6366f1'];
  const pieData = Object.keys(categoryMap).map((key, index) => ({
      name: key,
      value: categoryMap[key],
      color: colors[index % colors.length]
  }));

  if (pieData.length === 0) pieData.push({ name: 'Nenhum gasto', value: 1, color: '#e2e8f0' });

  // Transformação Dinâmica de AreaChart
  const dayMap: { [key: string]: { receitas: number; despesas: number } } = {};
  
  const agruparPorMes = filters?.month === 'all';

  receitas.forEach(r => {
      // se agruparPorMes is true, then split by [1] (MM), otherwise by [2] (DD)
      const keyStr = agruparPorMes ? r.data.split('-')[1] : r.data.split('-')[2];
      if(!dayMap[keyStr]) dayMap[keyStr] = { receitas: 0, despesas: 0 };
      dayMap[keyStr].receitas += Number(r.valor);
  });
  despesas.forEach(r => {
      const keyStr = agruparPorMes ? r.data.split('-')[1] : r.data.split('-')[2];
      if(!dayMap[keyStr]) dayMap[keyStr] = { receitas: 0, despesas: 0 };
      dayMap[keyStr].despesas += Number(r.valor);
  });

  // Sort by KeyStr (01, 02..)
  const areaData = Object.keys(dayMap).sort().map(d => {
      // Formata legend if month
      let legend = d;
      if (agruparPorMes) {
          const mNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
          legend = mNames[Number(d) - 1] || d;
      }
      return {
          name: legend,
          receitas: dayMap[d].receitas,
          despesas: dayMap[d].despesas
      }
  });

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto space-y-8 p-4">
        <div className="h-10 w-64 bg-slate-200 rounded-xl animate-pulse"></div>
        <DashboardStatsSkeleton />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
           <div className="lg:col-span-2"><ChartSkeleton /></div>
           <div><ChartSkeleton /></div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
      
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-800 tracking-tight">Dashboard Central</h1>
          <p className="text-slate-500 font-medium mt-1">Suas finanças familiares mastigadas em tempo real.</p>
        </div>
        
        {/* Filtros Rapidos Globais */}
        <div className="flex-1 max-w-2xl bg-slate-50 border border-slate-200 p-2 rounded-2xl shadow-sm">
           <DashboardFilters onFilterChange={setFilters} />
        </div>
      </div>

      {/* 4 Cards de Resumo Principais */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Balanço Atual" 
          amount={`R$ ${balanco.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`} 
          target={undefined}
          trend="Atualizado" 
          isPositive={balanco >= 0} 
          icon="fa-wallet" 
          colorClass="bg-blue-500" 
        />
        <StatCard 
          title="Receitas no Mês" 
          amount={`R$ ${totalReceitas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`} 
          trend={(receitas.length).toString() + " transações"} 
          isPositive={true} 
          icon="fa-arrow-down-up-across-line" 
          colorClass="bg-emerald-500" 
        />
        <StatCard 
          title="Despesas no Mês" 
          amount={`R$ ${totalDespesas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}`} 
          target={config?.metaGlobalGastos ? `R$ ${config.metaGlobalGastos.toLocaleString('pt-BR', {minimumFractionDigits: 2})}` : undefined}
          trend={(despesas.length).toString() + " transações"} 
          isPositive={config?.metaGlobalGastos ? totalDespesas <= config.metaGlobalGastos : totalDespesas < totalReceitas} 
          icon="fa-receipt" 
          colorClass="bg-red-500" 
        />
        <StatCard 
          title="Faturas (Estimado)" 
          amount="R$ 0,00" 
          trend="Em Breve" 
          isPositive={true} 
          icon="fa-credit-card" 
          colorClass="bg-purple-500" 
        />
      </div>

      {/* Grid de Gráficos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Chart de Fluxo Temporal */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 lg:col-span-2 flex flex-col min-h-[400px]">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-black text-slate-800 tracking-tight">Fluxo de Caixa Diário</h2>
            <button className="text-sm font-bold text-blue-600 hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-colors">Detalhar Pivot</button>
          </div>
          
          <div className="flex-1 w-full relative">
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={areaData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorReceitas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorDespesas" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 700}} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 700}} tickFormatter={(value) => `R$ ${value}`} />
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 700 }}
                />
                <Area type="monotone" dataKey="receitas" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorReceitas)" activeDot={{ r: 8, strokeWidth: 0, fill: '#10b981' }} />
                <Area type="monotone" dataKey="despesas" stroke="#ef4444" strokeWidth={3} fillOpacity={1} fill="url(#colorDespesas)" activeDot={{ r: 8, strokeWidth: 0, fill: '#ef4444' }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart de Categoria Donut */}
        <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 flex flex-col h-full">
          <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6">Composição de Gastos</h2>
          <div className="w-full relative flex justify-center py-4">
            <ResponsiveContainer width={240} height={240}>
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={95}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <RechartsTooltip 
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontWeight: 700 }}
                  formatter={(value: any) => `R$ ${value}`}
                />
              </PieChart>
            </ResponsiveContainer>
            
            {/* Círculo Interno Texto */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none pb-2">
               <span className="text-xs font-bold text-slate-400">Total</span>
               <span className="text-xl font-black text-slate-800">R$ {totalDespesas.toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
            </div>
          </div>
          
          <div className="mt-4 space-y-3">
             {pieData.map((item, index) => (
                <div key={`${item.name}-${index}`} className="flex justify-between items-center text-sm">
                   <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: item.color }}></div>
                      <span className="font-bold text-slate-600">{item.name}</span>
                   </div>
                   <span className="font-black text-slate-800">R$ {Number(item.value).toLocaleString('pt-BR', {minimumFractionDigits: 2})}</span>
                </div>
             ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default Dashboard;
