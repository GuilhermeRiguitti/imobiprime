'use server';

const API_URL = process.env.API_URL ?? 'http://localhost:3001/api/v1';

export type LeadState = { ok: boolean; message: string };

/**
 * Envia o lead pela API (server-side → sem CORS, sem expor a API ao browser).
 * O tenant vai no header x-tenant-id (resolvido na página). A API valida tudo
 * de novo (Zod) e grava ConsentRecord se houver consentimento.
 */
export async function submitLead(_prev: LeadState, formData: FormData): Promise<LeadState> {
  const tenantId = String(formData.get('tenantId') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const consent = formData.get('consent') === 'on';

  if (!tenantId) return { ok: false, message: 'Configuração inválida.' };
  if (!name) return { ok: false, message: 'Informe seu nome.' };
  if (!consent) return { ok: false, message: 'É necessário aceitar o contato para enviar.' };

  const email = String(formData.get('email') ?? '').trim();

  // UTMs capturadas no client (hidden input, JSON) — origem do lead no painel.
  let utm: Record<string, string> | undefined;
  try {
    const raw = String(formData.get('utm') ?? '');
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      utm = Object.fromEntries(
        Object.entries(parsed)
          .filter(([, v]) => typeof v === 'string')
          .slice(0, 12),
      ) as Record<string, string>;
    }
  } catch {
    /* utm malformada — ignora */
  }

  const body = {
    name,
    email: email || undefined,
    phone: String(formData.get('phone') ?? '').trim() || undefined,
    message: String(formData.get('message') ?? '').trim() || undefined,
    propertyId: String(formData.get('propertyId') ?? '').trim() || undefined,
    source: 'site',
    utm,
    consent,
    // Honeypot: repassado à API, que descarta silenciosamente se preenchido.
    website: String(formData.get('website') ?? '').trim() || undefined,
  };

  try {
    const res = await fetch(`${API_URL}/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-tenant-id': tenantId },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const e = (await res.json().catch(() => null)) as { message?: string } | null;
      return { ok: false, message: e?.message ?? 'Não foi possível enviar. Tente novamente.' };
    }
    return { ok: true, message: 'Recebemos seu contato! Em breve retornaremos.' };
  } catch {
    return { ok: false, message: 'Erro de conexão. Tente novamente.' };
  }
}
