import type {
  DashboardCardUsage,
  DashboardFlowPoint,
  DashboardSummary,
} from '../../services/db/DashboardRepository';
import type { CategoriaConfig } from '../../services/db/AdminRepository';
import type { UserConfig } from '../../services/db/ConfigRepository';

const PIE_COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#EC4899', '#8B5CF6', '#9CA3AF'];
const FAMILY_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const CARD_COLORS = ['#6366f1', '#ec4899', '#14b8a6', '#f97316', '#0ea5e9'];

export interface BurnRateDatum {
  name: string;
  value: number;
  fill: string;
}

export interface CategoryChartDatum {
  key: string;
  name: string;
  value: number;
  color: string;
  icon: string;
}

export interface FamilyChartDatum {
  userId: string;
  name: string;
  value: number;
  color: string;
}

export interface CardUsageChartDatum extends DashboardCardUsage {
  color: string;
}

export interface BudgetProgressDatum {
  id: string;
  categoriaId: string;
  categoriaNome: string;
  corHex: string;
  icone: string;
  escopo: 'familiar' | 'individual' | 'usuarios_especificos';
  limite: number;
  gasto: number;
  percentual: number;
}

export type InsightTone = 'blue' | 'red' | 'emerald' | 'purple';

export interface InsightMessage {
  tone: InsightTone;
  icon: string;
  title: string;
  text: string;
}

export interface SmartAction {
  title: string;
  description: string;
  path: string;
  icon: string;
  tone: InsightTone;
}

export interface DashboardMetricsResult {
  totalReceitas: number;
  totalDespesas: number;
  totalPendentes: number;
  balanco: number;
  percentualCusto: number;
  burnRateData: BurnRateDatum[];
  compGastosData: CategoryChartDatum[];
  partFamiliarData: FamilyChartDatum[];
  cartoesAnaliseData: CardUsageChartDatum[];
  fluxoData: DashboardFlowPoint[];
  budgetProgressData: BudgetProgressDatum[];
  insight: InsightMessage;
  smartActions: SmartAction[];
  formatBRL: (value: number) => string;
}

const INSIGHT_TITLES: Record<InsightTone, string> = {
  blue: 'Assistente de Finanças',
  red: 'Assistente de Finanças',
  emerald: 'Assistente de Finanças',
  purple: 'Assistente de Finanças',
};

export function formatDashboardCurrency(value: number) {
  return `R$ ${value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function computeDashboardMetrics(
  summary: DashboardSummary | null,
  categories: Record<string, CategoriaConfig>,
  orcamentos: import('../../services/db/OrcamentosRepository').Orcamento[],
  _config: UserConfig | null
): DashboardMetricsResult {
  const totalReceitas = summary?.totalReceitas ?? 0;
  const totalDespesas = summary?.totalDespesas ?? 0;
  const totalPendentes = summary?.totalPendentes ?? 0;
  const balanco = summary?.balanco ?? totalReceitas - totalDespesas;

  const percentualCusto =
    totalReceitas > 0
      ? Math.min(Math.round((totalDespesas / totalReceitas) * 100), 100)
      : totalDespesas > 0
        ? 100
        : 0;

  const burnRateData: BurnRateDatum[] = [
    {
      name: 'Gasto',
      value: percentualCusto,
      fill: percentualCusto > 85 ? '#ef4444' : '#3b82f6',
    },
    {
      name: 'Restante',
      value: 100 - percentualCusto,
      fill: '#f1f5f9',
    },
  ];

  const compGastosData: CategoryChartDatum[] =
    summary?.categoryBreakdown.length
      ? summary.categoryBreakdown.map((entry, index) => ({
          key: entry.key,
          name: categories[entry.key]?.nome || (entry.key === 'sem-categoria' ? 'Sem Categoria' : entry.key),
          value: entry.total,
          color: PIE_COLORS[index % PIE_COLORS.length],
          icon: categories[entry.key]?.icone || 'fa-tag',
        }))
      : [
          {
            key: 'none',
            name: 'Nenhum gasto',
            value: 1,
            color: '#f1f5f9',
            icon: 'fa-tag',
          },
        ];

  const partFamiliarData: FamilyChartDatum[] =
    summary?.familyBreakdown.length
      ? summary.familyBreakdown.map((entry, index) => ({
          userId: entry.userId,
          name: entry.name,
          value: entry.total,
          color: FAMILY_COLORS[index % FAMILY_COLORS.length],
        }))
      : [
          {
            userId: 'none',
            name: 'Sem dados',
            value: 1,
            color: '#f1f5f9',
          },
        ];

  const cartoesAnaliseData: CardUsageChartDatum[] = (summary?.cardUsage || []).map((entry, index) => ({
    ...entry,
    color: CARD_COLORS[index % CARD_COLORS.length],
  }));

  const fluxoData = summary?.flowData || [];
  const maiorGasto = compGastosData.find((item) => item.key !== 'none');
  const cartaoMaisPressionado = [...cartoesAnaliseData].sort((left, right) => right.porcentagem - left.porcentagem)[0];

  const budgetProgressData: BudgetProgressDatum[] = orcamentos.map((orc) => {
    const categoryTotal = summary?.categoryBreakdown.find((b) => b.key === orc.categoriaId)?.total || 0;
    const catConfig = categories[orc.categoriaId];
    const percent = orc.valor > 0 ? (categoryTotal / orc.valor) * 100 : 0;
    
    return {
      id: orc.id!,
      categoriaId: orc.categoriaId,
      categoriaNome: catConfig?.nome || 'Desconhecida',
      corHex: catConfig?.corHex || '#3b82f6',
      icone: catConfig?.icone || 'fa-tag',
      escopo: orc.escopo,
      limite: orc.valor,
      gasto: categoryTotal,
      percentual: percent, // Uncapped, so the UI can show "120% used"
    };
  }).sort((a, b) => b.percentual - a.percentual);

  let insight: InsightMessage = {
    tone: 'blue',
    icon: 'fa-thumbs-up',
    title: INSIGHT_TITLES.blue,
    text: 'Tudo sob controle! Suas finanças estão equilibradas.',
  };

  if (totalReceitas === 0 && totalDespesas === 0) {
    insight = {
      tone: 'blue',
      icon: 'fa-lightbulb',
      title: INSIGHT_TITLES.blue,
      text: 'Bem-vindo! Que tal adicionar sua primeira despesa ou receita pelo botão + abaixo?',
    };
  } else if (percentualCusto > 90) {
    insight = {
      tone: 'red',
      icon: 'fa-triangle-exclamation',
      title: INSIGHT_TITLES.red,
      text: `Atenção: você já comprometeu ${percentualCusto}% da sua renda neste período. Segure os gastos!`,
    };
  } else if (totalReceitas > 0 && percentualCusto < 60) {
    insight = {
      tone: 'emerald',
      icon: 'fa-seedling',
      title: INSIGHT_TITLES.emerald,
      text: 'Excelente! Você está poupando dinheiro. Que tal investir o que sobrar?',
    };
  } else if (maiorGasto) {
    insight = {
      tone: 'purple',
      icon: 'fa-magnifying-glass-chart',
      title: INSIGHT_TITLES.purple,
      text: `Seu maior gasto neste período é com ${maiorGasto.name} (${formatDashboardCurrency(maiorGasto.value)}).`,
    };
  }

  const smartActions: SmartAction[] = [];

  if (totalReceitas === 0 && totalDespesas === 0) {
    smartActions.push({
      title: 'Comecar pelo basico',
      description: 'Cadastre a primeira receita ou despesa para destravar os indicadores.',
      path: '/receitas',
      icon: 'fa-play',
      tone: 'blue',
    });
  }

  if (totalPendentes > 0) {
    smartActions.push({
      title: 'Quitar pendencias',
      description: `${formatDashboardCurrency(totalPendentes)} ainda esta em aberto nas despesas e faturas.`,
      path: '/despesas',
      icon: 'fa-file-invoice-dollar',
      tone: 'red',
    });
  }

  if (cartaoMaisPressionado && cartaoMaisPressionado.porcentagem >= 70) {
    smartActions.push({
      title: 'Revisar credito',
      description: `${cartaoMaisPressionado.name} ja consumiu ${cartaoMaisPressionado.porcentagem.toFixed(1)}% do limite.`,
      path: '/cartoes',
      icon: 'fa-credit-card',
      tone: 'purple',
    });
  }

  if (balanco > 0) {
    smartActions.push({
      title: 'Levar sobra para investimentos',
      description: `Voce ainda tem ${formatDashboardCurrency(balanco)} de saldo livre no periodo atual.`,
      path: '/investimentos',
      icon: 'fa-arrow-trend-up',
      tone: 'emerald',
    });
  }

  if (maiorGasto) {
    smartActions.push({
      title: 'Revisar maior categoria',
      description: `${maiorGasto.name} lidera os gastos com ${formatDashboardCurrency(maiorGasto.value)}.`,
      path: '/despesas',
      icon: 'fa-magnifying-glass-chart',
      tone: 'blue',
    });
  }

  return {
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
    smartActions: smartActions.slice(0, 3),
    formatBRL: formatDashboardCurrency,
  };
}
