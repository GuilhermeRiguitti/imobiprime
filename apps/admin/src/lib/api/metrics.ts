import { api } from '@/lib/api-client';
import type { MetricsOverview } from '@/types';

/** Métricas do tenant ativo — alimenta a visão geral do dashboard. */
export const metricsApi = {
  overview: () => api.get<MetricsOverview>('/metrics/overview'),
};
