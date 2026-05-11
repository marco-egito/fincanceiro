import { useEffect, useState } from 'react';
import { DashboardSummary, DashboardRepository } from '../services/db/DashboardRepository';
import { ConfigRepository, UserConfig } from '../services/db/ConfigRepository';
import { AdminRepository, CategoriaConfig } from '../services/db/AdminRepository';
import { FilterState } from '../components/DashboardFilters';

interface UseDashboardDataResult {
  loading: boolean;
  summary: DashboardSummary | null;
  config: UserConfig | null;
  categories: Record<string, CategoriaConfig>;
}

export function useDashboardData(
  currentUserId: string | undefined,
  filters: FilterState | null
): UseDashboardDataResult {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [config, setConfig] = useState<UserConfig | null>(null);
  const [categories, setCategories] = useState<Record<string, CategoriaConfig>>({});
  const [isSummaryLoading, setSummaryLoading] = useState(true);
  const [isConfigLoading, setConfigLoading] = useState(true);
  const [isCategoriesLoading, setCategoriesLoading] = useState(true);

  useEffect(() => {
    if (!currentUserId) {
      setConfig(null);
      setCategories({});
      setConfigLoading(false);
      setCategoriesLoading(false);
      return;
    }

    const configRepo = new ConfigRepository(currentUserId);
    const unsubscribeConfig = configRepo.listenConfig((nextConfig) => {
      setConfig(nextConfig);
      setConfigLoading(false);
    });

    const unsubscribeCategories = AdminRepository.listenCategorias((nextCategories) => {
      const mappedCategories = nextCategories.reduce<Record<string, CategoriaConfig>>((acc, category) => {
        acc[category.id] = category;
        return acc;
      }, {});

      setCategories(mappedCategories);
      setCategoriesLoading(false);
    });

    return () => {
      unsubscribeConfig();
      unsubscribeCategories();
    };
  }, [currentUserId]);

  useEffect(() => {
    if (!currentUserId || !filters) {
      setSummary(null);
      setSummaryLoading(true);
      return;
    }

    const dashboardRepo = new DashboardRepository();
    const userIds = filters.users.length ? filters.users : [currentUserId];
    let cancelled = false;

    setSummaryLoading(true);

    dashboardRepo
      .getSummary({
        year: filters.year,
        month: filters.month,
        userIds,
      })
      .then((nextSummary) => {
        if (!cancelled) {
          setSummary(nextSummary);
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          console.error('Erro ao carregar resumo do dashboard:', error);
          setSummary(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setSummaryLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [currentUserId, filters]);

  return {
    loading: !filters || isSummaryLoading || isConfigLoading || isCategoriesLoading,
    summary,
    config,
    categories,
  };
}
