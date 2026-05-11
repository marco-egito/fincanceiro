import { httpsCallable } from 'firebase/functions';
import { functions } from '../firebase';

export interface DashboardSummary {
  totalReceitas: number;
  totalDespesas: number;
  totalPendentes: number;
  balanco: number;
  receitasCount: number;
  despesasCount: number;
  categoryBreakdown: DashboardCategoryBreakdown[];
  familyBreakdown: DashboardFamilyBreakdown[];
  cardUsage: DashboardCardUsage[];
  flowData: DashboardFlowPoint[];
  generatedAt: string;
}

export interface DashboardCategoryBreakdown {
  key: string;
  total: number;
}

export interface DashboardFamilyBreakdown {
  userId: string;
  name: string;
  total: number;
}

export interface DashboardCardUsage {
  cardId: string;
  name: string;
  limite: number;
  valor: number;
  porcentagem: number;
}

export interface DashboardFlowPoint {
  key: string;
  label: string;
  receitas: number;
  despesas: number;
  saldo: number;
}

export interface DashboardSummaryRequest {
  year: string;
  month: string;
  userIds: string[];
}

export class DashboardRepository {
  async getSummary({ year, month, userIds }: DashboardSummaryRequest): Promise<DashboardSummary> {
    const callable = httpsCallable<DashboardSummaryRequest, DashboardSummary>(
      functions,
      'obterResumoDashboard'
    );

    const response = await callable({ year, month, userIds });
    return response.data;
  }
}
