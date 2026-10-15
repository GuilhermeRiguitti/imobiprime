import { api } from '@/lib/api-client';
import type { TenantStatus } from '@/types';

export interface TenantDetails {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  /** Meses até anonimizar lead inativo; null = padrão da plataforma (ADR-026). */
  leadRetentionMonths: number | null;
  createdAt: string;
}

/** Configuração do tenant ativo. PATCH exige ADMIN (API). */
export const tenantApi = {
  getCurrent: () => api.get<TenantDetails>('/tenants/current'),
  update: (input: { name?: string; leadRetentionMonths?: number | null }) =>
    api.patch<TenantDetails>('/tenants/current', input),
};
