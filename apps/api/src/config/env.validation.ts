import { z } from 'zod';

/**
 * Validação das variáveis de ambiente no boot (fail-fast). Recursos com modo
 * mock (Stripe, Resend, R2, domínios na Vercel) são opcionais — só o núcleo é exigido
 * em produção; em dev tudo tem fallback.
 */
const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(3001),
    DATABASE_URL: z.string().min(1).optional(),
    SESSION_SECRET: z.string().optional(),
    SESSION_TTL: z.coerce.number().int().min(0).optional(),
    CORS_ORIGINS: z.string().optional(),
    PLATFORM_DOMAIN: z.string().optional(),
    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    RESEND_API_KEY: z.string().optional(),
    APP_URL: z.string().url().optional(),
    APP_ONBOARDING_URL: z.string().url().optional(),
    SITE_API_SECRET: z.string().min(32, 'SITE_API_SECRET precisa de >= 32 caracteres').optional(),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).optional(),
  })
  .passthrough();

export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const parsed = EnvSchema.safeParse(config);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Variáveis de ambiente inválidas — ${issues}`);
  }

  const env = parsed.data;
  const isProd = env.NODE_ENV === 'production';

  if (isProd) {
    const missing: string[] = [];
    if (!env.DATABASE_URL) missing.push('DATABASE_URL');
    if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
      missing.push('SESSION_SECRET (>= 32 caracteres)');
    }
    if (missing.length > 0) {
      throw new Error(
        `Produção exige as variáveis: ${missing.join(', ')}. Corrija o ambiente antes de subir.`,
      );
    }
    // Par incompleto de Stripe indica configuração pela metade — melhor quebrar
    // no boot do que falhar silenciosamente no primeiro webhook.
    if (!!env.STRIPE_SECRET_KEY !== !!env.STRIPE_WEBHOOK_SECRET) {
      throw new Error(
        'STRIPE_SECRET_KEY e STRIPE_WEBHOOK_SECRET devem ser definidos juntos (ou nenhum, para modo mock).',
      );
    }
  }

  return env;
}
