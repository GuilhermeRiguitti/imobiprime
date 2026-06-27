import { api } from '@/lib/api-client';
import type {
  CreatePropertyInput,
  PaginatedResponse,
  Property,
  PropertyFilters,
  UpdatePropertyInput,
} from '@/types';

/**
 * Imóveis do tenant ATIVO. O tenant NÃO vai no payload nem na URL — a API o
 * resolve pelo `activeTenantId` da sessão (cookie) e valida o membership
 * (TenantGuard). Mutações exigem ADMIN/MODERADOR/EDITOR (RolesGuard); o delete
 * exige ADMIN/MODERADOR. A barreira real é o servidor — o front só faz UX.
 */
function buildQuery(filters: PropertyFilters, page: number, limit: number): string {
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

export const propertiesApi = {
  list: (filters: PropertyFilters = {}, page = 1, limit = 20) =>
    api.get<PaginatedResponse<Property>>(`/properties?${buildQuery(filters, page, limit)}`),
  get: (id: string) => api.get<Property>(`/properties/${id}`),
  create: (input: CreatePropertyInput) => api.post<Property>('/properties', input),
  update: (id: string, input: UpdatePropertyInput) =>
    api.patch<Property>(`/properties/${id}`, input),
  remove: (id: string) => api.del<void>(`/properties/${id}`),
};
