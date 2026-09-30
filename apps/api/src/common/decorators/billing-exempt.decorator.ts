import { SetMetadata } from '@nestjs/common';

export const BILLING_EXEMPT_KEY = 'billingExempt';

/**
 * Libera a rota para tenant com a carência de billing vencida (`locked`,
 * ADR-024). Sem isso o TenantGuard responde 402.
 *
 * Existe para não criar um beco sem saída: o tenant inadimplente precisa
 * alcançar a assinatura e o portal da Stripe justamente para pagar. Use só em
 * rotas de billing — nunca para "destravar" features.
 */
export const BillingExempt = () => SetMetadata(BILLING_EXEMPT_KEY, true);
