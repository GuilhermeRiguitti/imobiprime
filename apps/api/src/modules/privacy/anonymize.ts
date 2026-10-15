import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';

/**
 * Anonimização de dados de lead — regra ÚNICA, usada pelo pedido do titular
 * (ADR-025) e pela rotina de retenção (ADR-026). Se as duas divergissem, o
 * mesmo titular teria dados "apagados" de dois jeitos diferentes.
 */

/** Substitui o nome do titular (Lead.name é obrigatório no schema). */
export const ANONYMIZED_NAME = 'Titular anonimizado';

/** Prefixo dos pseudônimos: marca o que já foi tratado. */
export const PSEUDONYM_PREFIX = 'anon:';

/** Pseudônimo estável do e-mail: mantém a prova de consentimento ligável sem guardar o e-mail. */
export function pseudonymize(email: string): string {
  return `${PSEUDONYM_PREFIX}${createHash('sha256').update(email.trim().toLowerCase()).digest('hex')}`;
}

/**
 * Campos do lead após a anonimização. O lead NÃO recebe deletedAt: continua no
 * funil e nas métricas do tenant, que não mudam retroativamente (Art. 16
 * permite reter dado anonimizado).
 */
export const ANONYMIZED_LEAD_DATA = {
  name: ANONYMIZED_NAME,
  email: null,
  phone: null,
  message: null,
  utm: Prisma.DbNull,
  consent: false,
} satisfies Prisma.LeadUpdateManyMutationInput;
