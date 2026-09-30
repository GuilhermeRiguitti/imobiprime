/**
 * Estado de acesso de um tenant derivado do billing (doc 05 §8, ADR-024).
 *
 * Função pura e única fonte da regra: guard do admin, API pública (site) e
 * `/auth/me` chamam esta mesma função, então os três nunca discordam sobre um
 * tenant estar ou não em carência.
 *
 * - `full`    — ACTIVE: tudo liberado.
 * - `grace`   — PAST_DUE dentro da carência: tudo liberado, admin mostra aviso.
 * - `locked`  — PAST_DUE vencido: admin só alcança a assinatura (para pagar);
 *               site público fora do ar.
 * - `blocked` — CANCELED/SUSPENDED: admin e site bloqueados.
 * - `pending` — pré-onboarding: admin segue o fluxo de ativação; site fora do ar.
 */
export const BILLING_ACCESS = ['full', 'grace', 'locked', 'blocked', 'pending'] as const;
export type BillingAccessLevel = (typeof BILLING_ACCESS)[number];

export interface BillingAccess {
  access: BillingAccessLevel;
  /** Fim da carência — só em `grace`/`locked`. */
  graceEndsAt: Date | null;
}

export interface BillingSubject {
  status: string;
  pastDueSince: Date | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function billingAccess(
  tenant: BillingSubject,
  graceDays: number,
  now: Date = new Date(),
): BillingAccess {
  switch (tenant.status) {
    case 'ACTIVE':
      return { access: 'full', graceEndsAt: null };
    case 'PAST_DUE': {
      // Sem data (registro anterior à coluna ou webhook fora de ordem): a
      // carência conta a partir de agora — na dúvida, a favor do cliente.
      const since = tenant.pastDueSince ?? now;
      const graceEndsAt = new Date(since.getTime() + Math.max(graceDays, 0) * DAY_MS);
      return { access: now < graceEndsAt ? 'grace' : 'locked', graceEndsAt };
    }
    case 'PENDING':
      return { access: 'pending', graceEndsAt: null };
    default:
      // CANCELED, SUSPENDED e qualquer status desconhecido: fecha por padrão.
      return { access: 'blocked', graceEndsAt: null };
  }
}

/** O site público responde para este tenant? */
export function isSiteOnline(access: BillingAccessLevel): boolean {
  return access === 'full' || access === 'grace';
}
