import { api } from '@/lib/api-client';
import type { SessionProfile, LoginInput, ActiveTenant, Membership } from '@/types';

export const authApi = {
  /** Bootstrap: identidade + imobiliárias + tenant ativo. 401 se não logado. */
  me: () => api.get<SessionProfile>('/auth/me'),

  login: (input: LoginInput) =>
    api.post<{ user: { id: string; email: string; name: string | null } }>('/auth/login', input),

  logout: () => api.post<void>('/auth/logout'),

  memberships: () => api.get<Membership[]>('/auth/memberships'),

  selectTenant: (tenantId: string) =>
    api.post<{ activeTenant: ActiveTenant }>('/auth/select-tenant', { tenantId }),

  /** Contexto do convite para a tela de aceite (e-mail + imobiliária). */
  inviteInfo: (token: string) =>
    api.get<{ email: string; tenantName: string | null }>(
      `/auth/invite?token=${encodeURIComponent(token)}`,
    ),

  acceptInvite: (input: { token: string; name: string; password: string }) =>
    api.post<{ user: { id: string; email: string; name: string | null } }>(
      '/auth/accept-invite',
      input,
    ),

  forgotPassword: (email: string) => api.post<void>('/auth/forgot-password', { email }),

  resetPassword: (input: { token: string; password: string }) =>
    api.post<{ user: { id: string; email: string; name: string | null } }>(
      '/auth/reset-password',
      input,
    ),
};
