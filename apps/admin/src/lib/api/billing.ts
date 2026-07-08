import { api } from '@/lib/api-client';
import type { Subscription } from '@/types';

/** Assinatura do tenant ativo. Só ADMIN (API). */
export const billingApi = {
  getSubscription: () => api.get<Subscription>('/billing/subscription'),
  createPortalSession: (returnUrl: string) =>
    api.post<{ url: string }>('/billing/portal', { returnUrl }),
};
