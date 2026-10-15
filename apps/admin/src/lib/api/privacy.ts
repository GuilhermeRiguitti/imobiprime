import { api } from '@/lib/api-client';
import type { PrivacyRequest, PrivacyRequestStatus, PrivacySubjectData } from '@/types';

/** Pedidos LGPD de titulares do tenant ativo. Todas as rotas exigem ADMIN (API). */
export const privacyApi = {
  list: (status?: PrivacyRequestStatus) =>
    api.get<PrivacyRequest[]>(`/privacy-requests${status ? `?status=${status}` : ''}`),
  get: (id: string) =>
    api.get<{ request: PrivacyRequest; data: PrivacySubjectData }>(`/privacy-requests/${id}`),
  export: (id: string) => api.get<Record<string, unknown>>(`/privacy-requests/${id}/export`),
  anonymize: (id: string) =>
    api.post<{ anonymizedLeads: number; pseudonymizedConsents: number }>(
      `/privacy-requests/${id}/anonymize`,
    ),
  correctLead: (
    id: string,
    leadId: string,
    data: { name?: string; email?: string; phone?: string },
  ) => api.patch<{ id: string }>(`/privacy-requests/${id}/leads/${leadId}`, data),
  resolve: (id: string, status: 'COMPLETED' | 'REJECTED', note?: string) =>
    api.patch<PrivacyRequest>(`/privacy-requests/${id}`, { status, note }),
};

export const PRIVACY_TYPE_LABELS: Record<PrivacyRequest['type'], string> = {
  ACCESS: 'Acesso aos dados',
  CORRECTION: 'Correção',
  DELETION: 'Eliminação',
  PORTABILITY: 'Portabilidade',
  CONSENT_REVOCATION: 'Revogação de consentimento',
};

export const PRIVACY_STATUS_LABELS: Record<PrivacyRequest['status'], string> = {
  PENDING_VERIFICATION: 'Aguardando confirmação',
  OPEN: 'Em aberto',
  COMPLETED: 'Atendido',
  REJECTED: 'Recusado',
};
