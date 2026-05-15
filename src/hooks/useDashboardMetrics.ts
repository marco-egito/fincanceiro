import { useMemo } from 'react';
import { DashboardSummary, type DashboardFlowPoint } from '../services/db/DashboardRepository';
import { CategoriaConfig } from '../services/db/AdminRepository';
import { UserConfig } from '../services/db/ConfigRepository';
import {
  computeDashboardMetrics,
  type BurnRateDatum,
  type CardUsageChartDatum,
  type CategoryChartDatum,
  type FamilyChartDatum,
  type InsightMessage,
  type SmartAction,
} from '../features/dashboard/dashboardMetricsRules';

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
  smartActions: SmartAction[];
  formatBRL: (value: number) => string;
}

export function useDashboardMetrics(
  summary: DashboardSummary | null,
  categories: Record<string, CategoriaConfig>,
  _config: UserConfig | null
): UseDashboardMetricsResult {
  return useMemo(() => computeDashboardMetrics(summary, categories, _config), [categories, summary, _config]);
}
