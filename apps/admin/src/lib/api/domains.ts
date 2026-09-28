import { api } from '@/lib/api-client';
import type { Domain } from '@/types';

/** Domínios do tenant ativo. Todas as rotas exigem ADMIN (API). */
export const domainsApi = {
  list: () => api.get<Domain[]>('/domains'),
  add: (hostname: string) => api.post<Domain>('/domains', { hostname }),
  verify: (id: string) => api.patch<Domain>(`/domains/${id}/verify`),
  /** Torna principal: canonical + redirect 301 dos demais hostnames (só ACTIVE). */
  setPrimary: (id: string) => api.patch<Domain>(`/domains/${id}/primary`),
  remove: (id: string) => api.del<void>(`/domains/${id}`),
};
