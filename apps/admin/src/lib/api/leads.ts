import { api } from '@/lib/api-client';
import type { Lead, LeadFilters, LeadStatus, PaginatedResponse } from '@/types';

/**
 * Leads do tenant ativo (sessão). Leitura: qualquer cargo; mudança de status:
 * ADMIN/MODERADOR/MARKETING; delete: só ADMIN. A barreira real é a API.
 */
function buildQuery(filters: LeadFilters, page: number, limit: number): string {
  const params = new URLSearchParams();
  params.set('page', String(page));
  params.set('limit', String(limit));
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  return params.toString();
}

export const leadsApi = {
  list: (filters: LeadFilters = {}, page = 1, limit = 20) =>
    api.get<PaginatedResponse<Lead>>(`/leads?${buildQuery(filters, page, limit)}`),
  get: (id: string) => api.get<Lead>(`/leads/${id}`),
  updateStatus: (id: string, status: LeadStatus) =>
    api.patch<Lead>(`/leads/${id}/status`, { status }),
  remove: (id: string) => api.del<void>(`/leads/${id}`),
};
