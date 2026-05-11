import { useMemo } from 'react';
import {
  DashboardCardUsage,
  DashboardFlowPoint,
  DashboardSummary,
} from '../services/db/DashboardRepository';
import { CategoriaConfig } from '../services/db/AdminRepository';
import { UserConfig } from '../services/db/ConfigRepository';

const PIE_COLORS = ['#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#6366F1', '#EC4899', '#8B5CF6', '#9CA3AF'];
const FAMILY_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
const CARD_COLORS = ['#6366f1', '#ec4899', '#14b8a6', '#f97316', '#0ea5e9'];

interface BurnRateDatum {
  name: string;
  value: number;
  fill: string;
}

interface CategoryChartDatum {
  key: string;
  name: string;
  value: number;
  color: string;
  icon: string;
}

interface FamilyChartDatum {
  userId: string;
  name: string;
  value: number;
  color: string;
}

interface CardUsageChartDatum extends DashboardCardUsage {
  color: string;
}

type InsightTone = 'blue' | 'red' | 'emerald' | 'purple';

interface InsightMessage {
  tone: InsightTone;
  icon: string;
  title: string;
  text: string;
}

interface UseDashboardMetricsResult {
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
  insight: InsightMessage;
  formatBRL: (value: number) => string;
}

const INSIGHT_TITLES: Record<InsightTone, string> = {
  blue: 'Assistente de Finanças',
  red: 'Assistente de Finanças',
  emerald: 'Assistente de Finanças',
  purple: 'Assistente de Finanças',
};

export function useDashboardMetrics(
  summary: DashboardSummary | null,
  categories: Record<string, CategoriaConfig>,
  _config: UserConfig | null
): UseDashboardMetricsResult {
  return useMemo(() => {
    const totalReceitas = summary?.totalReceitas ?? 0;
    const totalDespesas = summary?.totalDespesas ?? 0;
    const totalPendentes = summary?.totalPendentes ?? 0;
    const balanco = summary?.balanco ?? totalReceitas - totalDespesas;

    const formatBRL = (value: number) =>
      `R$ ${value.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`;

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
            name:
              categories[entry.key]?.nome ||
              (entry.key === 'sem-categoria' ? 'Sem Categoria' : entry.key),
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
        text: `Seu maior gasto neste período é com ${maiorGasto.name} (${formatBRL(maiorGasto.value)}).`,
      };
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
      insight,
      formatBRL,
    };
  }, [categories, summary, _config]);
}
