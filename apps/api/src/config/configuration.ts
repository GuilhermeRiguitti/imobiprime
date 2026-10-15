export default () => ({
  port: parseInt(process.env.PORT ?? '3001', 10),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigins: process.env.CORS_ORIGINS ?? 'http://localhost:3002,http://localhost:3000',
  // Domínio raiz da plataforma (subdomínios de tenant + cookie compartilhado).
  // Codinome do projeto é "imobimaster"; o domínio de produção é configurável aqui.
  platformDomain: process.env.PLATFORM_DOMAIN ?? 'imobimaster.com.br',

  database: {
    url: process.env.DATABASE_URL,
  },

  session: {
    // Mínimo 32 caracteres (exigência do iron-session).
    secret: process.env.SESSION_SECRET ?? '',
    cookieName: process.env.SESSION_COOKIE_NAME ?? 'imobimaster_session',
    // TTL em segundos (7 dias). 0 = sessão de navegador.
    ttl: parseInt(process.env.SESSION_TTL ?? '604800', 10),
    // Domínio do cookie em produção (compartilhado entre api/app/landing).
    cookieDomain: process.env.SESSION_COOKIE_DOMAIN || undefined,
  },

  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY ?? '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? '',
    pricingTableId: process.env.STRIPE_PRICING_TABLE_ID ?? '',
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY ?? '',
  },

  resend: {
    apiKey: process.env.RESEND_API_KEY ?? '',
    from: process.env.EMAIL_FROM ?? 'noreply@imobimaster.com.br',
  },

  app: {
    url: process.env.APP_URL ?? 'http://localhost:3002',
    onboardingUrl: process.env.APP_ONBOARDING_URL ?? 'http://localhost:3002/onboarding',
  },

  // Vitrine pública (apps/site): usada para disparar revalidação ISR ao salvar
  // branding/imóvel/marketing. Sem as duas envs, o disparo é no-op (TTL cobre).
  site: {
    url: process.env.SITE_URL ?? '',
    revalidateSecret: process.env.REVALIDATE_SECRET ?? '',
    // Autentica o IP do visitante que o site repassa em x-client-ip (ADR-027).
    // Sem ele, o throttle das rotas públicas conta o servidor do site.
    apiSecret: process.env.SITE_API_SECRET ?? '',
  },

  // Saltos de proxy confiáveis na frente da API (Railway = 1; + Cloudflare
  // proxied = 2). Sem isso req.ip é o IP do proxy — todos os usuários caem no
  // mesmo balde de rate limit (ADR-027).
  trustProxyHops: parseInt(
    process.env.TRUST_PROXY_HOPS ?? (process.env.NODE_ENV === 'production' ? '1' : '0'),
    10,
  ),

  // Redis (rate limiting distribuído). Sem REDIS_URL o throttler fica in-memory
  // (suficiente em instância única; multi-instância EXIGE Redis).
  redis: {
    url: process.env.REDIS_URL ?? '',
  },

  // Observabilidade opcional (Sentry). Sem DSN, desativado.
  sentry: {
    dsn: process.env.SENTRY_DSN ?? '',
  },

  // Cloudflare for SaaS (custom hostnames). Sem as duas envs, domínios custom
  // operam em modo mock (cadastro/instruções funcionam; verificação não).
  cloudflare: {
    apiToken: process.env.CLOUDFLARE_API_TOKEN ?? '',
    zoneId: process.env.CLOUDFLARE_ZONE_ID ?? '',
  },

  // Limites por plano (priceId da Stripe → quotas). JSON em PLAN_LIMITS, ex.:
  // {"price_basic":{"maxProperties":30,"maxUsers":3,"monthlyAmount":149},
  //  "price_pro":{"maxProperties":200,"maxUsers":10,"monthlyAmount":299}}
  // Tenants sem assinatura/priceId desconhecido caem nos defaults abaixo.
  // monthlyAmount (BRL) alimenta a estimativa de MRR do painel da plataforma.
  billing: {
    // Dias de carência após a falha de pagamento (PAST_DUE) antes de tirar o
    // site do ar e restringir o admin à tela de assinatura (doc 05 §8).
    graceDays: parseInt(process.env.BILLING_GRACE_DAYS ?? '7', 10),
  },

  retention: {
    // Meses sem interação (updatedAt) até um lead ser anonimizado — padrão da
    // plataforma; cada tenant pode definir o seu (6–120). ADR-026.
    leadMonths: parseInt(process.env.LEAD_RETENTION_MONTHS ?? '24', 10),
    // Dias entre a remoção de um lead no painel (soft delete) e o expurgo definitivo.
    purgeDeletedAfterDays: parseInt(process.env.PURGE_DELETED_AFTER_DAYS ?? '30', 10),
    // Liga/desliga a rotina diária (ex.: desligar em réplicas extras).
    enabled: (process.env.RETENTION_JOB_ENABLED ?? 'true') !== 'false',
  },

  plans: {
    limits: process.env.PLAN_LIMITS ?? '',
    defaultMaxProperties: parseInt(process.env.PLAN_DEFAULT_MAX_PROPERTIES ?? '100', 10),
    defaultMaxUsers: parseInt(process.env.PLAN_DEFAULT_MAX_USERS ?? '10', 10),
  },

  // Storage de mídia (Cloudflare R2, S3-compatível). Sem credenciais completas,
  // o StorageService cai automaticamente no driver "mock" (URLs de placeholder)
  // para permitir desenvolvimento/seed antes de provisionar o bucket.
  storage: {
    r2: {
      accountId: process.env.R2_ACCOUNT_ID ?? '',
      accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
      bucket: process.env.R2_BUCKET ?? '',
      // URL pública do bucket (domínio R2 público ou domínio custom via CDN).
      publicUrl: (process.env.R2_PUBLIC_URL ?? '').replace(/\/$/, ''),
    },
  },
});
