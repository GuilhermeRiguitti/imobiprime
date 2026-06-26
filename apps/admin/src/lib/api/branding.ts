import { api } from '@/lib/api-client';
import type { Branding, UpdateBrandingInput } from '@/types';

/**
 * Branding do tenant ATIVO. O tenant não vai no payload nem na URL —
 * a API o resolve pelo `activeTenantId` da sessão (cookie) e valida o
 * membership. GET: qualquer membro. PATCH: ADMIN ou MARKETING (RolesGuard).
 */
export const brandingApi = {
  get: () => api.get<Branding>('/branding'),
  update: (input: UpdateBrandingInput) => api.patch<Branding>('/branding', input),
};
