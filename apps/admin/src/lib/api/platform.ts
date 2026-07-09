import { api } from '@/lib/api-client';
import type { PlatformMetrics, PlatformTenant } from '@/types';

/** Painel da PLATAFORMA (super-admin). A API exige User.isPlatformAdmin. */
export const platformApi = {
  tenants: () => api.get<PlatformTenant[]>('/platform/tenants'),
  metrics: () => api.get<PlatformMetrics>('/platform/metrics'),
};
