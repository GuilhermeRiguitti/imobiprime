'use server';

import type { components } from '@/lib/api-schema';
import { getSiteHost } from '@/lib/host';
import { visitorHeaders } from '@/lib/visitor';

const API_URL = process.env.API_URL ?? 'http://localhost:3001/api/v1';

type CreateBody = components['schemas']['CreatePrivacyRequestInput'];
type RequestType = CreateBody['type'];
type Verified = components['schemas']['PrivacyRequestVerifiedResponse'];

export type PrivacyState = { ok: boolean; message: string };

const TYPES: RequestType[] = [
  'ACCESS',
  'CORRECTION',
  'DELETION',
  'PORTABILITY',
  'CONSENT_REVOCATION',
];

/**
 * Pedido do titular (LGPD Art. 18) — ADR-025. O host sai do próprio request
 * (nunca de campo do form), então ninguém abre pedido em nome de outro tenant.
 */
export async function submitPrivacyRequest(
  _prev: PrivacyState,
  formData: FormData,
): Promise<PrivacyState> {
  const email = String(formData.get('email') ?? '').trim();
  const type = String(formData.get('type') ?? '') as RequestType;

  if (!email) return { ok: false, message: 'Informe o e-mail usado no contato com a imobiliária.' };
  if (!TYPES.includes(type)) return { ok: false, message: 'Escolha o tipo de solicitação.' };

  const body: CreateBody = {
    host: getSiteHost(),
    email,
    type,
    name: String(formData.get('name') ?? '').trim() || undefined,
    details: String(formData.get('details') ?? '').trim() || undefined,
    website: String(formData.get('website') ?? '').trim() || undefined,
  };

  try {
    const res = await fetch(`${API_URL}/public/privacy-requests`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...visitorHeaders() },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    if (res.status === 429) {
      return {
        ok: false,
        message: 'Muitas solicitações seguidas. Tente de novo em alguns minutos.',
      };
    }
    if (!res.ok) {
      const e = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
      const msg = Array.isArray(e?.message) ? e?.message.join(', ') : e?.message;
      return { ok: false, message: msg ?? 'Não foi possível registrar. Tente novamente.' };
    }
    // Mensagem idêntica exista ou não o e-mail na base (a API também não revela).
    return {
      ok: true,
      message:
        'Pronto! Enviamos um link de confirmação para o seu e-mail. O pedido só segue depois que você confirmar.',
    };
  } catch {
    return { ok: false, message: 'Erro de conexão. Tente novamente.' };
  }
}

export async function confirmPrivacyRequest(
  _prev: PrivacyState,
  formData: FormData,
): Promise<PrivacyState> {
  const token = String(formData.get('token') ?? '');
  if (!token) return { ok: false, message: 'Link inválido.' };

  try {
    const res = await fetch(`${API_URL}/public/privacy-requests/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...visitorHeaders() },
      body: JSON.stringify({ token }),
      cache: 'no-store',
    });
    if (!res.ok) {
      return { ok: false, message: 'Link inválido ou expirado. Faça uma nova solicitação.' };
    }
    const data = (await res.json()) as Verified;
    return {
      ok: true,
      message: `Solicitação confirmada. ${data.tenantName} tem até 15 dias para responder no seu e-mail.`,
    };
  } catch {
    return { ok: false, message: 'Erro de conexão. Tente novamente.' };
  }
}
