# 12 — Deploy & Runbook de Produção

Guia para colocar o ImobiMaster em produção. O código é **mock-first**: tudo funciona sem credenciais, e cada integração é ativada por variável de ambiente (ADR-017). Você pode subir primeiro e plugar Stripe/R2/Cloudflare depois.

## 1. Arquitetura de produção

| Peça                  | Onde                           | Por quê                                                                                                                     |
| --------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| `apps/api` (NestJS)   | **Railway** (ou Render)        | processo Node long-running; serverless degrada NestJS (ADR-001). Build pelo [`apps/api/Dockerfile`](../apps/api/Dockerfile) |
| Postgres              | **Supabase**                   | banco gerenciado + backups automáticos; pooler (Supavisor) incluso                                                          |
| `apps/admin`          | **Vercel**                     | host único `admin.<dominio>` (ADR-009)                                                                                      |
| `apps/site`           | **Vercel**                     | wildcard `*.<dominio>` + domínios custom; ISR e `next/image` nativos                                                        |
| Mídia                 | Cloudflare R2                  | upload presigned direto do browser                                                                                          |
| Domínios dos clientes | Cloudflare for SaaS            | custom hostnames + SSL automático                                                                                           |
| E-mail                | Resend                         | transacional                                                                                                                |

Nada roda em Docker Compose em produção — o compose do repositório é **só infraestrutura local de dev**.

## 2. Supabase (banco) — faça isto primeiro

1. Criar projeto no Supabase, anotar a senha do banco.
2. Em **Project Settings → Database → Connection string**, copiar **duas** URLs:

| Variável       | Porta                         | Uso                                                              |
| -------------- | ----------------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL` | **6543** (pooler / Supavisor) | runtime da API — acrescente `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL`   | **5432** (conexão direta)     | `prisma migrate deploy`                                          |

```bash
DATABASE_URL="postgresql://postgres.<ref>:<senha>@aws-0-<regiao>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.<ref>:<senha>@aws-0-<regiao>.pooler.supabase.com:5432/postgres"
```

> **Por que duas.** O pooler em modo _transaction_ não suporta advisory locks nem DDL longo — migrations falham através dele. O schema declara `directUrl` justamente para o Prisma usar a conexão direta só nas migrations ([`schema.prisma`](../apps/api/prisma/schema.prisma)). Sem `DIRECT_URL` definida, o Prisma CLI recusa a rodar.
>
> **`connection_limit=1`** evita estourar o limite de conexões do plano quando a plataforma escala réplicas.

## 3. API no Railway

1. Novo projeto → **Empty Service** (sem conectar o repositório: o deploy é manual pelo GitHub Actions — §4.1). Dê um nome ao serviço (ex.: `api`).
2. O [`railway.json`](../railway.json) já define: build por Dockerfile, `preDeployCommand` com `prisma migrate deploy`, healthcheck em `/health` e restart `ON_FAILURE` com até 10 tentativas (com uma instância só, desistir cedo deixaria a API fora do ar após uma queda curta do banco). Não precisa configurar build manualmente. Mantenha **1 réplica** (ADR-028).
3. Variáveis de ambiente (Settings → Variables):

```bash
NODE_ENV=production
DATABASE_URL=...        # pooler :6543 (passo 2)
DIRECT_URL=...          # direta :5432 (passo 2)
SESSION_SECRET=...      # openssl rand -base64 48
SESSION_COOKIE_DOMAIN=.<dominio>
PLATFORM_DOMAIN=<dominio>
CORS_ORIGINS=https://admin.<dominio>
APP_URL=https://admin.<dominio>
APP_ONBOARDING_URL=https://admin.<dominio>/onboarding
SITE_URL=https://<dominio>
REVALIDATE_SECRET=...   # mesmo valor no projeto do site na Vercel
SITE_API_SECRET=...     # mesmo valor no site; sem ele o rate limit público conta o servidor do site (ADR-027)
TRUST_PROXY_HOPS=1      # 2 se o api.<dominio> estiver proxied (nuvem laranja) na Cloudflare
```

4. Gerar o domínio público (Settings → Networking) e apontar `api.<dominio>` para ele.
5. `PORT` é injetada pela plataforma — não defina.
6. Smoke test: `curl https://api.<dominio>/health` → `{"status":"ok","db":"up"}`.

> **Render como alternativa:** New → Web Service → Docker, `Dockerfile Path = apps/api/Dockerfile`, Health Check Path `/health`, e o mesmo comando de migração em **Pre-Deploy Command**. As variáveis são idênticas.

## 4. Frontends na Vercel

Dois projetos separados, ambos apontando para o mesmo repositório:

| Projeto             | Root Directory | Domínio                              |
| ------------------- | -------------- | ------------------------------------ |
| `imobimaster-admin` | `apps/admin`   | `admin.<dominio>`                    |
| `imobimaster-site`  | `apps/site`    | `<dominio>` + wildcard `*.<dominio>` |

Crie cada projeto importando o repositório e defina o Root Directory da tabela. A Vercel detecta Next.js e o workspace pnpm automaticamente. Cada app tem um `vercel.json` com headers de segurança e `git.deploymentEnabled: false` — push no repositório **não** publica nada (nem preview); o deploy é manual pelo GitHub Actions (§4.1).

**Variáveis do admin:**

```bash
NEXT_PUBLIC_API_URL=https://api.<dominio>/api/v1
```

**Variáveis do site:**

```bash
API_URL=https://api.<dominio>/api/v1
REVALIDATE_SECRET=...        # igual ao da API
SITE_API_SECRET=...          # igual ao da API
IMAGE_REMOTE_HOSTS=<host-publico-do-R2>
```

**Wildcard:** no projeto do site, adicionar o domínio `*.<dominio>` (a Vercel pede um registro `CNAME` na zona). É isso que faz `imobiliaria-x.<dominio>` resolver para a vitrine do tenant.

### 4.1 Deploy manual pelo GitHub Actions (ADR-029)

Cada app tem seu workflow, disparado só à mão em **Actions → <workflow> → Run workflow** (ou `gh workflow run deploy-api.yml`), e só a partir do `main`:

| Workflow | Arquivo | O que faz |
| --- | --- | --- |
| Deploy API | [`deploy-api.yml`](../.github/workflows/deploy-api.yml) | `railway up --ci`: build pelo Dockerfile, migrations no pre-deploy, troca de versão após o `/health`; depois um smoke test se `API_URL` existir |
| Deploy Admin | [`deploy-admin.yml`](../.github/workflows/deploy-admin.yml) | `vercel pull` → `vercel build --prod` → `vercel deploy --prebuilt --prod` |
| Deploy Site | [`deploy-site.yml`](../.github/workflows/deploy-site.yml) | idem, no projeto do site |

Os dois da Vercel usam o reutilizável [`_deploy-vercel.yml`](../.github/workflows/_deploy-vercel.yml). Os jobs rodam no environment `production` do GitHub — dá para exigir aprovação em **Settings → Environments**.

Configuração única em **Settings → Secrets and variables → Actions**:

| Tipo | Nome | De onde vem |
| --- | --- | --- |
| secret | `RAILWAY_TOKEN` | Railway → Project Settings → Tokens (Project Token do ambiente `production`) |
| variable | `RAILWAY_SERVICE` | nome do serviço da API no Railway |
| variable | `API_URL` | opcional, `https://api.<dominio>` — habilita o smoke test |
| secret | `VERCEL_TOKEN` | vercel.com → Account Settings → Tokens |
| secret | `VERCEL_ORG_ID` | Team Settings → General → Team ID (ou `orgId` em `.vercel/project.json` após `vercel link`) |
| secret | `VERCEL_ADMIN_PROJECT_ID` | projeto do admin → Settings → General → Project ID |
| secret | `VERCEL_SITE_PROJECT_ID` | projeto do site → Settings → General → Project ID |

As envs **dos apps** continuam nos painéis do Railway e da Vercel; os secrets acima só autorizam o deploy. A ordem num go-live é API → admin → site.

## 5. DNS (resumo)

| Registro                    | Aponta para                                             |
| --------------------------- | ------------------------------------------------------- |
| `api.<dominio>`             | domínio do serviço no Railway                           |
| `admin.<dominio>`           | Vercel (projeto admin)                                  |
| `<dominio>` e `*.<dominio>` | Vercel (projeto site)                                   |
| `ssl.<dominio>`             | fallback origin do Cloudflare for SaaS → Vercel do site |

## 6. Ativando as integrações (mock → real)

### Stripe

1. Criar produtos/preços; anotar cada `priceId` e preencher `PLAN_LIMITS` (quotas + `monthlyAmount`, que alimenta o MRR do `/platform`).
2. Pricing Table → `STRIPE_PRICING_TABLE_ID` + `STRIPE_PUBLISHABLE_KEY`.
3. Webhook para `https://api.<dominio>/webhooks/stripe`, eventos: `checkout.session.completed`, `customer.subscription.*`, `invoice.paid`, `invoice.payment_failed` → copiar `STRIPE_WEBHOOK_SECRET`; setar `STRIPE_SECRET_KEY`.
4. As duas chaves são validadas **em par** no boot: definir só uma derruba a API de propósito.
5. Teste local: `stripe listen --forward-to localhost:3001/webhooks/stripe`. Sem conta: `POST /api/v1/onboarding/dev/mock-checkout`.
6. Retenção LGPD (ADR-026): `LEAD_RETENTION_MONTHS` (padrão 24), `PURGE_DELETED_AFTER_DAYS` (padrão 30). A rotina roda às 03h (horário de Brasília) dentro da API; com mais de uma réplica, deixe `RETENTION_JOB_ENABLED=true` em só uma (rodar em duas é inofensivo, apenas redundante).
7. Carência de inadimplência: `BILLING_GRACE_DAYS` (padrão 7) — dias em PAST_DUE com site no ar antes de tirá-lo do ar e restringir o admin à assinatura (doc 05 §8). Alinhe com as retentativas configuradas no Smart Retries da Stripe.

### Cloudflare R2

1. Bucket + token S3 → `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL`.
2. **CORS do bucket:** liberar `PUT` a partir de `https://admin.<dominio>` — o upload é presigned, direto do browser.
3. Adicionar o host público em `IMAGE_REMOTE_HOSTS` (Vercel, projeto site).

### Resend

Verificar o domínio de envio → `RESEND_API_KEY` + `EMAIL_FROM=noreply@<dominio>`.

### Cloudflare for SaaS

1. Ativar na zona e configurar o **fallback origin** (`ssl.<dominio>` → Vercel do site).
2. Token com `SSL and Certificates: Edit` → `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ZONE_ID`.
3. Fluxo: cliente cadastra o domínio no painel → API registra o custom hostname → cliente cria o CNAME → "Verificar" consulta o status (ACTIVE quando o SSL é emitido).

### Sentry (opcional)

`SENTRY_DSN` na API liga o report de erros 5xx.

## 7. Operação

- **Logs:** pino em JSON com request id; cookies e `authorization` redigidos. Railway/Vercel coletam stdout.
- **Health:** `GET /health` valida o banco — use no monitor de uptime (UptimeRobot/BetterStack).
- **Backups:** o Supabase faz backup diário automático (PITR nos planos pagos). **Teste a restauração ao menos uma vez** num projeto de staging e anote o RTO/RPO reais.
- **Escala:** a API roda em **uma instância** (ADR-028); o rate limit conta em memória.
- **Rotação de segredos:** trocar `SESSION_SECRET` desloga todo mundo (planeje a janela). Chaves de Stripe/R2/Resend giram sem downtime: troque a env e redeploy.
- **Migrations:** rodam no `preDeployCommand`; se uma falhar, o deploy aborta e a versão anterior continua servindo.

## 8. Checklist de go-live

- [ ] `GET /health` responde `db: up` em produção
- [ ] Checkout Stripe de ponta a ponta (webhook → e-mail → onboarding → login)
- [ ] Upload de imagem real no R2 aparecendo no site
- [ ] Lead enviado no site chega em `/dashboard/leads` + e-mail de notificação
- [ ] Domínio custom de teste com status ACTIVE e SSL válido
- [ ] Banner de consentimento aparece e nenhuma tag dispara antes do aceite
- [ ] `sitemap.xml` e `robots.txt` respondendo por tenant
- [ ] Restauração de backup testada em staging
- [ ] Política de Privacidade e Termos publicados (pendência jurídica — [09](09-compliance-lgpd.md) e [`legal/`](legal/))
