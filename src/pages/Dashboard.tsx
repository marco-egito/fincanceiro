import { useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardStatsSkeleton, ChartSkeleton } from '../components/Skeletons';
import { useAuth } from '../context/AuthContext';
import { DashboardFilters, FilterState } from '../components/DashboardFilters';
import { ConfigRepository } from '../services/db/ConfigRepository';
import { ErrorBoundary, WidgetErrorFallback } from '../components/ErrorBoundary';
import { BudgetProgress } from '../components/BudgetProgress';
import { useDashboardData } from '../hooks/useDashboardData';
import { useDashboardMetrics } from '../hooks/useDashboardMetrics';
import { gerarRelatorioPDF } from '../utils/relatorioPDF';
import { gerarInsightsFinanceiros } from '../utils/geminiAI';

const buildDashboardFilterKey = (filters: FilterState | null) => {
  if (!filters) {
    return 'dashboard:pending';
  }

  return `${filters.year}:${filters.month}:${filters.users.join(',')}`;
};

interface TooltipEntry {
  color?: string;
  fill?: string;
  name?: string;
  value?: number | string;
}

interface PremiumTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string | number;
  formatter?: (value: number, name: string, entry: TooltipEntry) => ReactNode;
}

interface StatCardProps {
  title: string;
  amount: string;
  target?: string;
  trend?: string;
  isPositive: boolean;
  icon: string;
  colorClass: string;
  borderClass: string;
  ringClass: string;
}

const INSIGHT_THEME_CLASSES = {
  blue: {
    container: 'bg-blue-50 border-blue-100',
    icon: 'bg-blue-100 text-blue-600',
    title: 'text-blue-800',
    text: 'text-blue-700',
  },
  red: {
    container: 'bg-red-50 border-red-100',
    icon: 'bg-red-100 text-red-600',
    title: 'text-red-800',
    text: 'text-red-700',
  },
  emerald: {
    container: 'bg-emerald-50 border-emerald-100',
    icon: 'bg-emerald-100 text-emerald-600',
    title: 'text-emerald-800',
    text: 'text-emerald-700',
  },
  purple: {
    container: 'bg-purple-50 border-purple-100',
    icon: 'bg-purple-100 text-purple-600',
    title: 'text-purple-800',
    text: 'text-purple-700',
  },
} as const;

const SMART_ACTION_THEME_CLASSES = {
  blue: 'border-blue-100 bg-blue-50 text-blue-700',
  red: 'border-red-100 bg-red-50 text-red-700',
  emerald: 'border-emerald-100 bg-emerald-50 text-emerald-700',
  purple: 'border-purple-100 bg-purple-50 text-purple-700',
} as const;

const PremiumTooltip = ({ active, payload, label, formatter }: PremiumTooltipProps) => {
  if (!active || !payload?.length) {
    return null;
  }

  return (
    <div className="bg-white/90 backdrop-blur-md border border-slate-200/50 shadow-xl rounded-2xl p-4 min-w-[150px]">
      {label ? <p className="text-slate-500 font-bold text-xs mb-2 uppercase tracking-wide">{label}</p> : null}
      <div className="space-y-2">
        {payload.map((entry, index) => {
          const value = Number(entry.value || 0);
          const name = String(entry.name || '');
          return (
            <div key={`item-${name}-${index}`} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color || entry.fill }} />
                <span className="text-sm font-bold text-slate-700">{name}</span>
              </div>
              <span className="text-sm font-black text-slate-900">
                {formatter ? formatter(value, name, entry) : value}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const StatCard = ({
  title,
  amount,
  target,
  trend,
  isPositive,
  icon,
  colorClass,
  borderClass,
  ringClass,
}: StatCardProps) => (
  <div className={`bg-white rounded-[24px] p-6 shadow-sm border ${borderClass} flex flex-col justify-between h-[160px] relative overflow-hidden group hover:shadow-md transition-all duration-300`}>
    <div className={`absolute -right-6 -top-6 w-32 h-32 rounded-full opacity-[0.03] transition-transform duration-500 group-hover:scale-150 ${colorClass}`} />
    <div className="flex justify-between items-start z-10 w-full gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-[10px] font-black text-slate-400 mb-1 uppercase tracking-wider">{title}</p>
        <h3 className="text-2xl lg:text-[1.35rem] xl:text-3xl font-black text-slate-800 tracking-tighter truncate" title={amount}>
          {amount}
        </h3>
        {target ? <p className="text-[10px] font-bold text-slate-400 mt-1">Limite: {target}</p> : null}
      </div>
      <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center text-white shadow-sm ring-4 ${ringClass} ${colorClass} shrink-0`}>
        <i className={`fa-solid ${icon} text-lg`} />
      </div>
    </div>

    <div className="z-10 flex items-center gap-2 mt-4">
      {trend ? (
        <div className={`px-2 py-1 rounded-lg text-xs font-black ${isPositive ? 'bg-emerald-100/50 text-emerald-600' : 'bg-red-100/50 text-red-600'}`}>
          {isPositive ? <i className="fa-solid fa-arrow-trend-down mr-1.5" /> : <i className="fa-solid fa-arrow-trend-up mr-1.5" />}
          {trend}
        </div>
      ) : (
        <span className="text-xs font-bold text-slate-400">Dados do período selecionado</span>
      )}
    </div>
  </div>
);

const DashboardWidgetBoundary = ({
  title,
  resetKeys,
  className = '',
  message,
  children,
}: {
  title: string;
  resetKeys: unknown[];
  className?: string;
  message?: string;
  children: ReactNode;
}) => (
  <div className={className}>
    <ErrorBoundary
      resetKeys={resetKeys}
      fallbackRender={({ resetErrorBoundary }) => (
        <WidgetErrorFallback title={title} message={message} onRetry={resetErrorBoundary} />
      )}
    >
      {children}
    </ErrorBoundary>
  </div>
);

const Dashboard = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const [filters, setFilters] = useState<FilterState | null>(null);
  const dashboardResetKey = buildDashboardFilterKey(filters);

  const { loading, summary, config, categories, orcamentos } = useDashboardData(currentUser?.uid, filters);
  const {
    totalReceitas,
    totalDespesas,
    totalPendentes,
    balanco,
    percentualCusto,
    burnRateData,
    compGastosData,
    partFamiliarData,
    cartoesAnaliseData,
    fluxoData,
    budgetProgressData,
    insight,
    smartActions,
    formatBRL,
  } = useDashboardMetrics(summary, categories, orcamentos, config);

  const handleExportPDF = () => {
    if (!summary) return;
    const userName = currentUser?.displayName || currentUser?.email || 'Usuário';
    gerarRelatorioPDF({
      mes: filters?.month || String(new Date().getMonth() + 1).padStart(2, '0'),
      ano: filters?.year || String(new Date().getFullYear()),
      totalReceitas,
      totalDespesas,
      balanco,
      totalPendentes,
      percentualCusto,
      compGastosData,
      cartoesAnaliseData,
      partFamiliarData,
      insight,
      userName
    });
  };

  const [aiInsightText, setAiInsightText] = useState<string | null>(null);
  const [loadingAiInsight, setLoadingAiInsight] = useState(false);

  useEffect(() => {
    if (!config?.geminiApiKey || !summary) {
      setAiInsightText(null);
      return;
    }

    const freq = config.aiInsightsFrequency || 'daily';
    if (freq === 'never') {
      setAiInsightText(null);
      return;
    }

    // Calculadora de validade do Cache
    const today = new Date().toISOString().split('T')[0];
    const isSameDay = config.aiInsightsLastUpdate?.startsWith(today);
    const lastUpdateDate = config.aiInsightsLastUpdate ? new Date(config.aiInsightsLastUpdate) : new Date(0);
    
    // Checa se está na mesma semana (menos de 7 dias)
    const diffTime = Math.abs(new Date().getTime() - lastUpdateDate.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    const isSameWeek = diffDays <= 7;

    const useCache = 
      (freq === 'daily' && isSameDay) || 
      (freq === 'weekly' && isSameWeek);

    // Se o cache é válido e ele existe, desliga o carregamento e usa ele!
    if (useCache && config.aiInsightsCache) {
      setAiInsightText(config.aiInsightsCache);
      return;
    }

    setLoadingAiInsight(true);
    
    const timeoutId = setTimeout(() => {
      gerarInsightsFinanceiros({
        totalReceitas,
        totalDespesas,
        balanco,
        percentualCusto,
        compGastosData: compGastosData.map(c => ({ name: c.name, value: c.value }))
      }, config.geminiApiKey!)
        .then((text) => {
          setAiInsightText(text);
          // Salva no banco de dados para evitar chamar de novo
          if (currentUser && freq !== 'always') {
            const configRepo = new ConfigRepository(currentUser.uid);
            configRepo.updateConfig({
              aiInsightsCache: text,
              aiInsightsLastUpdate: new Date().toISOString()
            }).catch(e => console.error('Erro ao salvar cache:', e));
          }
        })
        .catch((err) => {
          if (!String(err).includes('429')) {
            console.error('Erro ao gerar insights:', err);
          }
          // Fallback: se der erro (como o de cota 429) mas tivermos um cache antigo salvo, nós exibimos ele pra tela não ficar em branco!
          if (config.aiInsightsCache) {
            setAiInsightText(config.aiInsightsCache);
          } else {
            setAiInsightText(null);
          }
        })
        .finally(() => {
          setLoadingAiInsight(false);
        });
    }, 1500);

    return () => clearTimeout(timeoutId);
  }, [config?.geminiApiKey, config?.aiInsightsFrequency, config?.aiInsightsCache, config?.aiInsightsLastUpdate, summary, totalReceitas, totalDespesas, balanco, percentualCusto, currentUser]);

  const insightTheme = INSIGHT_THEME_CLASSES[insight.tone];
  const quickActions = [
    {
      title: 'Lançar receita',
      description: 'Abrir o histórico de ganhos e cadastrar uma nova entrada.',
      path: '/receitas',
      icon: 'fa-arrow-trend-up',
      badge: 'Entrada',
      className: 'bg-emerald-600 text-white shadow-emerald-600/20',
      iconClass: 'bg-white/15 text-white',
    },
    {
      title: 'Controlar despesas',
      description: 'Registrar gasto, pagar fatura ou importar PDF da fatura.',
      path: '/despesas',
      icon: 'fa-receipt',
      badge: 'Saída',
      className: 'bg-red-600 text-white shadow-red-600/20',
      iconClass: 'bg-white/15 text-white',
    },
    {
      title: 'Acompanhar investimentos',
      description: 'Entrar em aportes, carteira, rendimentos e evolução.',
      path: '/investimentos',
      icon: 'fa-chart-line',
      badge: 'Patrimônio',
      className: 'bg-blue-600 text-white shadow-blue-600/20',
      iconClass: 'bg-white/15 text-white',
    },
    {
      title: 'Gerir cartões',
      description: 'Visualizar limites, uso de crédito e operação das faturas.',
      path: '/cartoes',
      icon: 'fa-credit-card',
      badge: 'Crédito',
      className: 'bg-slate-900 text-white shadow-slate-900/20',
      iconClass: 'bg-white/15 text-white',
    },
    {
      title: 'Abrir ajustes',
      description: 'Perfil, família, metas, tutoriais, tema e segurança.',
      path: '/configuracoes',
      icon: 'fa-sliders',
      badge: 'Config',
      className: 'bg-violet-600 text-white shadow-violet-600/20',
      iconClass: 'bg-white/15 text-white',
    },
  ];

  const filtersPortal =
    document.getElementById('header-filters-portal') &&
    createPortal(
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
          <div className="lg:col-span-2">
            <ChartSkeleton />
          </div>
          <div>
            <ChartSkeleton />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto space-y-8 animate-in fade-in zoom-in-95 duration-500 pb-20">
      {filtersPortal}

      <div className="flex justify-between items-center bg-white/80 p-5 rounded-[24px] border border-slate-100/60 shadow-sm backdrop-blur-md">
        <div>
          <h2 className="text-xl font-black text-slate-800 tracking-tight">Painel Financeiro</h2>
          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-0.5">Acompanhamento e estatísticas do mês</p>
        </div>
        <button
          id="tour-dashboard-export"
          onClick={handleExportPDF}
          className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-2.5 px-5 rounded-2xl shadow-lg shadow-blue-500/10 transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center gap-2 text-xs"
        >
          <i className="fa-solid fa-file-pdf text-sm"></i> Exportar PDF
        </button>
      </div>

      <section id="tour-dashboard-actions" className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
        {quickActions.map((item) => (
          <button
            key={item.title}
            type="button"
            onClick={() => navigate(item.path)}
            className={`rounded-[28px] p-5 text-left shadow-lg transition-all hover:-translate-y-1 hover:shadow-xl ${item.className}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <span className="inline-flex rounded-full bg-white/12 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-white/85">
                  {item.badge}
                </span>
                <h3 className="mt-4 text-xl font-black">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{item.description}</p>
              </div>
              <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.iconClass}`}>
                <i className={`fa-solid ${item.icon} text-lg`} />
              </div>
            </div>
          </button>
        ))}
      </section>

      {smartActions.length > 0 && (
        <section id="tour-smart-actions" className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {smartActions.map((action) => (
            <button
              key={action.title}
              type="button"
              onClick={() => navigate(action.path)}
              className={`rounded-[24px] border p-5 text-left shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md ${SMART_ACTION_THEME_CLASSES[action.tone]}`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em] opacity-70">Proximo passo</p>
                  <h3 className="mt-3 text-lg font-black text-slate-800">{action.title}</h3>
                  <p className="mt-2 text-sm font-medium text-slate-600">{action.description}</p>
                </div>
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/70 text-current">
                  <i className={`fa-solid ${action.icon} text-lg`} />
                </div>
              </div>
            </button>
          ))}
        </section>
      )}

      {budgetProgressData.length > 0 && (
        <section className="grid grid-cols-1">
          <BudgetProgress budgets={budgetProgressData} formatBRL={formatBRL} />
        </section>
      )}

      <div id="tour-assistente" className={`rounded-2xl p-4 sm:p-5 flex gap-4 items-start sm:items-center shadow-sm border ${insightTheme.container}`}>
        <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${insightTheme.icon}`}>
          <i className={`fa-solid ${config?.geminiApiKey ? 'fa-wand-magic-sparkles' : insight.icon} text-lg`} />
        </div>
        <div className="flex-1">
          <h4 className={`text-sm font-black mb-0.5 ${insightTheme.title}`}>
            {insight.title} {config?.geminiApiKey ? '✨' : ''}
          </h4>
          <p className={`text-sm font-medium leading-snug ${insightTheme.text}`}>
            {loadingAiInsight ? (
              <span className="flex items-center gap-2 animate-pulse">
                <i className="fa-solid fa-circle-notch fa-spin text-xs" />
                Gerando insights personalizados com IA...
              </span>
            ) : (
              aiInsightText || insight.text
            )}
          </p>
        </div>
      </div>

      <div id="tour-cards" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <DashboardWidgetBoundary title="Receitas no período" resetKeys={[dashboardResetKey, totalReceitas]}>
          <StatCard
            title="Receitas no Período"
            amount={formatBRL(totalReceitas)}
            isPositive={true}
            icon="fa-wallet"
            colorClass="bg-emerald-500"
            borderClass="border-l-4 border-l-emerald-500 border-y-slate-100 border-r-slate-100"
            ringClass="ring-emerald-500/20"
          />
        </DashboardWidgetBoundary>
        <DashboardWidgetBoundary title="Despesas no período" resetKeys={[dashboardResetKey, totalDespesas, config?.metaGlobalGastos ?? 0]}>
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
        </DashboardWidgetBoundary>
        <DashboardWidgetBoundary title="Saldo atual" resetKeys={[dashboardResetKey, balanco]}>
          <StatCard
            title="Saldo Atual (Livre)"
            amount={formatBRL(balanco)}
            isPositive={balanco >= 0}
            icon="fa-building-columns"
            colorClass="bg-blue-500"
            borderClass="border-l-4 border-l-blue-500 border-y-slate-100 border-r-slate-100"
            ringClass="ring-blue-500/20"
          />
        </DashboardWidgetBoundary>
        <DashboardWidgetBoundary title="Faturas pendentes" resetKeys={[dashboardResetKey, totalPendentes]}>
          <StatCard
            title="Faturas (Pendentes)"
            amount={formatBRL(totalPendentes)}
            isPositive={totalPendentes === 0}
            icon="fa-credit-card"
            colorClass="bg-orange-500"
            borderClass="border-l-4 border-l-orange-500 border-y-slate-100 border-r-slate-100"
            ringClass="ring-orange-500/20"
          />
        </DashboardWidgetBoundary>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <DashboardWidgetBoundary
          title="Fluxo de caixa mensal"
          className="lg:col-span-2"
          resetKeys={[dashboardResetKey, fluxoData.length, totalReceitas, totalDespesas]}
        >
          <div id="tour-chart-fluxo" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 flex flex-col min-h-[420px] relative overflow-hidden backdrop-blur-md hover:shadow-lg transition-shadow">
            <div className="absolute top-0 right-0 w-64 h-64 bg-blue-100/40 rounded-full blur-3xl -z-10 translate-x-1/2 -translate-y-1/2" />
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-chart-line" />
                </div>
                Fluxo de Caixa Mensal
              </h2>
            </div>

            <div className="flex-1 w-full min-h-[300px] mt-4">
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={fluxoData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSaldo" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 13, fontWeight: 700 }} dy={15} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 13, fontWeight: 700 }}
                    tickFormatter={(value) => `R$ ${value}`}
                  />
                  <RechartsTooltip content={<PremiumTooltip formatter={(value) => formatBRL(value)} />} cursor={{ fill: '#f8fafc' }} />
                  <Legend iconType="circle" wrapperStyle={{ paddingTop: '20px', fontWeight: 800, fontSize: '13px' }} />
                  <Bar dataKey="receitas" name="Receitas" fill="#10b981" radius={[6, 6, 0, 0]} maxBarSize={30} />
                  <Bar dataKey="despesas" name="Despesas" fill="#ef4444" radius={[6, 6, 0, 0]} maxBarSize={30} />
                  <Line type="monotone" dataKey="saldo" name="Saldo" stroke="#3b82f6" strokeWidth={4} activeDot={{ r: 8, strokeWidth: 0, fill: '#3b82f6' }} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </DashboardWidgetBoundary>

        <DashboardWidgetBoundary title="Eficiência financeira" resetKeys={[dashboardResetKey, percentualCusto, totalReceitas, totalDespesas]}>
          <div id="tour-chart-burnrate" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 flex flex-col items-center justify-center min-h-[420px] backdrop-blur-md relative hover:shadow-lg transition-shadow">
            <h2 className="text-xl font-black text-slate-800 tracking-tight w-full text-left flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-fire" />
              </div>
              Eficiência Financeira
            </h2>
            <div className="flex-1 w-full relative flex justify-center items-center mt-6 h-[240px]">
              <ResponsiveContainer width="100%" height={240} className="mx-auto aspect-square">
                <PieChart>
                  <Pie
                    data={burnRateData}
                    cx="50%"
                    cy="50%"
                    innerRadius={80}
                    outerRadius={110}
                    startAngle={90}
                    endAngle={-270}
                    dataKey="value"
                    stroke="none"
                    cornerRadius={10}
                  >
                    {burnRateData.map((entry, index) => (
                      <Cell key={`burn-${entry.name}-${index}`} fill={entry.fill} />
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
              Proporção do quanto da sua receita está sendo consumida pelas despesas atuais.
            </p>
          </div>
        </DashboardWidgetBoundary>

        <DashboardWidgetBoundary title="Composição de gastos" resetKeys={[dashboardResetKey, compGastosData.length, totalDespesas]}>
          <div id="tour-chart-composicao" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-1 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
            <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-shapes" />
              </div>
              Composição de Gastos
            </h2>
            <div className="flex-1 relative mt-4">
              <div className="hidden md:flex justify-center items-center h-full relative">
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie
                      data={compGastosData}
                      cx="50%"
                      cy="50%"
                      innerRadius={70}
                      outerRadius={95}
                      paddingAngle={5}
                      dataKey="value"
                      stroke="none"
                      cornerRadius={6}
                    >
                      {compGastosData.map((entry, index) => (
                        <Cell key={`comp-${entry.key}-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip content={<PremiumTooltip formatter={(value) => formatBRL(value)} />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Total</span>
                  <span className="text-lg font-black text-slate-800 max-w-[100px] truncate" title={formatBRL(totalDespesas)}>
                    {totalDespesas >= 1000 ? `R$ ${(totalDespesas / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}k` : formatBRL(totalDespesas)}
                  </span>
                </div>
              </div>

              <div className="md:hidden flex flex-col gap-4 mt-2">
                {compGastosData.slice(0, 5).map((item, index) => {
                  const percent = totalDespesas > 0 ? (item.value / totalDespesas) * 100 : 0;
                  return (
                    <div key={`mob-comp-${item.key}-${index}`} className="flex flex-col gap-1.5">
                      <div className="flex justify-between items-end">
                        <span className="text-sm font-bold text-slate-700 flex items-center gap-2">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                          {item.name}
                        </span>
                        <span className="text-xs font-black text-slate-800">{formatBRL(item.value)}</span>
                      </div>
                      <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden flex">
                        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${percent}%`, backgroundColor: item.color }} />
                      </div>
                    </div>
                  );
                })}
                {compGastosData.length > 5 ? (
                  <div className="text-center mt-2 pb-2">
                    <span className="text-xs font-bold text-slate-400">+ {compGastosData.length - 5} outras categorias</span>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </DashboardWidgetBoundary>

        <DashboardWidgetBoundary title="Uso de cartões" resetKeys={[dashboardResetKey, cartoesAnaliseData.length]}>
          <div id="tour-chart-uso-limite" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-1 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
            <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-credit-card" />
              </div>
              Uso de Cartões
            </h2>
            <div className="flex-1 overflow-y-auto space-y-5 pr-2 styled-scrollbar">
              {cartoesAnaliseData.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400">
                  <i className="fa-regular fa-credit-card text-4xl mb-3 opacity-20" />
                  <p className="text-sm font-bold">Nenhum gasto pendente</p>
                </div>
              ) : (
                cartoesAnaliseData.map((item, index) => {
                  const alert = item.porcentagem >= 80;
                  return (
                    <div key={`${item.cardId}-${index}`} className="bg-slate-50 rounded-2xl p-4 border border-slate-100 hover:border-slate-200 transition-colors">
                      <div className="flex justify-between items-center mb-3">
                        <span className={`text-sm font-black ${alert ? 'text-red-500' : 'text-slate-700'} truncate mr-2`}>
                          {item.name} {alert ? <i className="fa-solid fa-triangle-exclamation ml-1 text-xs" /> : null}
                        </span>
                        <span className={`text-xs whitespace-nowrap ${alert ? 'text-red-600 font-black' : 'text-slate-500 font-bold'}`}>
                          {formatBRL(item.valor)} / {formatBRL(item.limite)}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden flex">
                        <div className={`${alert ? 'bg-red-500' : 'bg-blue-500'} h-full rounded-full transition-all duration-700`} style={{ width: `${item.porcentagem}%` }} />
                      </div>
                      {alert ? (
                        <p className="text-[10px] text-red-500 mt-2 font-bold bg-red-50 px-2 py-1 rounded inline-block">
                          Atenção: Limite próximo do fim ({item.porcentagem.toFixed(0)}%)
                        </p>
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </DashboardWidgetBoundary>

        <DashboardWidgetBoundary title="Participação familiar" resetKeys={[dashboardResetKey, partFamiliarData.length]}>
          <div id="tour-chart-familiar" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 lg:col-span-1 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
            <h2 className="text-xl font-black text-slate-800 tracking-tight mb-6 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <i className="fa-solid fa-users" />
              </div>
              Participação Familiar
            </h2>
            <div className="flex-1 w-full mt-4">
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie data={partFamiliarData} cx="50%" cy="50%" outerRadius={100} dataKey="value" stroke="#fff" strokeWidth={3}>
                    {partFamiliarData.map((entry, index) => (
                      <Cell key={`family-${entry.userId}-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip content={<PremiumTooltip formatter={(value) => formatBRL(value)} />} />
                  <Legend iconType="circle" wrapperStyle={{ fontWeight: 800, fontSize: '13px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </DashboardWidgetBoundary>

        <DashboardWidgetBoundary title="Análise de cartões de crédito" className="lg:col-span-3" resetKeys={[dashboardResetKey, cartoesAnaliseData.length]}>
          <div id="tour-chart-analise" className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-slate-100/60 flex flex-col min-h-[400px] backdrop-blur-md hover:shadow-lg transition-shadow">
            <div className="flex justify-between items-center mb-8">
              <h2 className="text-xl font-black text-slate-800 tracking-tight flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-pink-50 text-pink-600 flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-money-check-dollar" />
                </div>
                Análise de Cartões de Crédito (Pendentes)
              </h2>
            </div>

            <div className="flex-1 w-full mt-4">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={cartoesAnaliseData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 13, fontWeight: 700 }} dy={10} />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: '#64748b', fontSize: 13, fontWeight: 700 }}
                    tickFormatter={(value) => (value >= 1000 ? `R$ ${value / 1000}k` : `R$ ${value}`)}
                  />
                  <RechartsTooltip content={<PremiumTooltip formatter={(value) => formatBRL(value)} />} cursor={{ fill: '#f8fafc' }} />
                  <Bar dataKey="valor" name="Limite Utilizado" radius={[6, 6, 0, 0]} maxBarSize={60}>
                    {cartoesAnaliseData.map((entry, index) => (
                      <Cell key={`card-${entry.cardId}-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </DashboardWidgetBoundary>
      </div>
    </div>
  );
};

export default Dashboard;
