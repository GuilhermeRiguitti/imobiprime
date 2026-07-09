# 12 — Deploy & Runbook de Produção

Guia passo-a-passo para colocar o ImobiMaster em produção e plugar as integrações reais (o código é **mock-first**: tudo funciona sem credenciais, e cada integração é ativada por env).

## 1. Topologia

| Peça | Onde | Observações |
|---|---|---|
| `apps/api` (NestJS) | Railway / Render | processo Node dedicado (ADR-001); porta via `PORT` |
| Postgres | Neon / Supabase | usar pooler (PgBouncer) na `DATABASE_URL` |
| Redis | Upstash / Railway | rate limiting distribuído (`REDIS_URL`) |
| `apps/admin` (Next.js) | Vercel | host único `admin.<dominio>` (ADR-009) |
| `apps/site` (Next.js) | Vercel | wildcard `*.<dominio>` + domínios custom |
| Assets | Cloudflare R2 | presigned upload direto do browser |
| Domínios custom | Cloudflare for SaaS | custom hostnames + SSL automático |
| E-mail | Resend | transacional (onboarding, convites, leads) |

## 2. Ordem de deploy

1. **Postgres**: criar o banco; guardar `DATABASE_URL` (com pooler para a API).
2. **API** (Railway/Render):
   - Build: `pnpm install && pnpm --filter @imobimaster/api build`
   - Pré-start (release): `pnpm --filter @imobimaster/api exec prisma migrate deploy`
   - Start: `node apps/api/dist/main`
   - Envs mínimas de prod (o boot **falha** sem elas — `env.validation.ts`): `NODE_ENV=production`, `DATABASE_URL`, `SESSION_SECRET` (≥32 chars — `openssl rand -base64 32`).
   - Demais: `PLATFORM_DOMAIN`, `CORS_ORIGINS` (host do admin), `SESSION_COOKIE_DOMAIN=.<dominio>`, `APP_URL`/`APP_ONBOARDING_URL` (host do admin), `SITE_URL` + `REVALIDATE_SECRET`, `REDIS_URL`, `PLAN_LIMITS`.
3. **Admin** (Vercel): projeto apontando para `apps/admin`; env `NEXT_PUBLIC_API_URL=https://api.<dominio>/api/v1`; domínio `admin.<dominio>`.
4. **Site** (Vercel): projeto apontando para `apps/site`; envs `API_URL`, `REVALIDATE_SECRET` (igual ao da API), `IMAGE_REMOTE_HOSTS` (host público do R2); domínios: `*.<dominio>` (wildcard) — depois os custom hostnames chegam via Cloudflare.
5. **DNS**: `api.` → Railway/Render · `admin.` → Vercel · `*.<dominio>` → Vercel (site) · `ssl.<dominio>` → fallback origin do Cloudflare for SaaS.
6. **Smoke test**: `GET https://api.<dominio>/health` deve responder `{"status":"ok","db":"up"}`.

## 3. Plugando as integrações reais (mock → prod)

### Stripe
1. Criar produtos/preços; anotar cada `priceId` e preencher `PLAN_LIMITS` (quotas + `monthlyAmount` p/ MRR do `/platform`).
2. Criar a Pricing Table; `STRIPE_PRICING_TABLE_ID` + `STRIPE_PUBLISHABLE_KEY`.
3. Webhook: endpoint `https://api.<dominio>/webhooks/stripe`, eventos `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed` → copiar `STRIPE_WEBHOOK_SECRET`; setar `STRIPE_SECRET_KEY`.
4. **Importante:** `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET` devem ser definidos juntos (o boot valida o par).
5. Teste local sem conta: `POST /api/v1/onboarding/dev/mock-checkout` (dev-only). Com conta: `stripe listen --forward-to localhost:3001/webhooks/stripe`.

### Cloudflare R2 (mídia)
1. Criar bucket + token S3 (Access Key/Secret) → `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` (domínio público do bucket).
2. **CORS do bucket**: permitir `PUT` a partir de `https://admin.<dominio>` (upload presigned é direto do browser).
3. Adicionar o host público em `IMAGE_REMOTE_HOSTS` do site (next/image).
4. Sem as 5 envs → modo mock (placeholders picsum).

### Resend (e-mail)
1. Verificar o domínio de envio; `RESEND_API_KEY` + `EMAIL_FROM=noreply@<dominio>`.
2. Sem a key → e-mails são apenas logados (mock).

### Cloudflare for SaaS (domínios custom)
1. Zona do domínio na Cloudflare; ativar Cloudflare for SaaS e configurar o **fallback origin** (`ssl.<dominio>` → Vercel do site).
2. Token de API com `SSL and Certificates: Edit` → `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ZONE_ID`.
3. Fluxo: admin cadastra o domínio → API registra o custom hostname → cliente cria o CNAME → botão "Verificar" consulta o status (ACTIVE quando o SSL é emitido).
4. Sem as envs → modo mock (cadastro/instruções funcionam; verificação fica em VERIFYING).

### Sentry (opcional)
`SENTRY_DSN` na API ativa o report de erros 500+. Frontends: instalar `@sentry/nextjs` nos projetos Vercel quando desejar (não incluído por padrão).

## 4. Operação

- **Logs**: pino em JSON (prod) com request id; cookies redigidos. Railway/Render coletam stdout.
- **Health**: `GET /health` verifica o banco — usar como healthcheck da plataforma e em monitor de uptime (UptimeRobot/BetterStack).
- **Backups**: Neon/Supabase têm PITR/backup automático — **habilitar e testar restore** em staging ao menos 1x (anotar RTO/RPO praticados).
- **Rate limiting**: multi-instância exige `REDIS_URL` (sem isso o contador é por instância).
- **Rotação de segredos**: `SESSION_SECRET` invalida todas as sessões ao trocar (combinar janela); chaves Stripe/R2/Resend rotacionáveis sem downtime (trocar env + redeploy).

## 5. Checklist go-live

- [ ] `migrate deploy` rodou e `GET /health` = `db: up`
- [ ] Checkout Stripe de teste ponta-a-ponta (webhook → e-mail → onboarding → login)
- [ ] Upload de imagem real no R2 + imagem renderizando no site
- [ ] Lead do site chega no `/dashboard/leads` + e-mail de notificação
- [ ] Domínio custom de teste ACTIVE com SSL
- [ ] Banner de consentimento aparece e tags só disparam após aceite
- [ ] `sitemap.xml`/`robots.txt` respondendo por tenant
- [ ] Backup restaurado com sucesso em ambiente de teste
- [ ] Política de Privacidade/Termos publicados (pendência jurídica — doc 09)
