# 12 — Deploy & Runbook de Produção

Guia para colocar o ImobiMaster em produção. O código é **mock-first**: tudo funciona sem credenciais, e cada integração é ativada por variável de ambiente (ADR-017). Você pode subir primeiro e plugar Stripe/R2/Resend/domínios depois.

## 1. Arquitetura de produção

| Peça                  | Onde                         | Por quê                                                                                                                     |
| --------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `apps/api` (NestJS)   | **Railway** (ou Render)      | processo Node long-running; serverless degrada NestJS (ADR-001). Build pelo [`apps/api/Dockerfile`](../apps/api/Dockerfile) |
| Postgres              | **Supabase**                 | banco gerenciado + backups automáticos; pooler (Supavisor) incluso                                                          |
| `apps/admin`          | **Vercel**                   | host único `admin.<dominio>` (ADR-009)                                                                                      |
| `apps/site`           | **Vercel**                   | wildcard `*.<dominio>` + domínios custom; ISR e `next/image` nativos                                                        |
| Mídia                 | Cloudflare R2                | upload presigned direto do browser                                                                                          |
| Domínios dos clientes | **Vercel** (projeto do site) | a API cadastra cada domínio no projeto pela REST API; SSL automático por domínio (ADR-030)                                  |
| E-mail                | Resend                       | transacional                                                                                                                |

Nada roda em Docker Compose em produção — o compose do repositório é **só infraestrutura local de dev**.

## 2. Supabase (banco) — faça isto primeiro

1. Criar projeto no Supabase, anotar a senha do banco (só letras e números — caracteres como `@ # / % ? &` quebram a URL). Na criação, **desmarque** "Enable Data API", "Automatically expose new tables" e "Enable automatic RLS": a API acessa o banco só pelo Prisma, e a Data API seria uma segunda porta de entrada para as tabelas. O RLS por tenant (fase 2) entra pelas migrations, não por trigger do painel.
2. Em **Connect → ORMs → Prisma**, copiar **duas** URLs:

| Variável       | Porta                           | Uso                                                              |
| -------------- | ------------------------------- | ---------------------------------------------------------------- |
| `DATABASE_URL` | **6543** (pooler / Supavisor)   | runtime da API — acrescente `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL`   | **5432** (pooler, modo session) | `prisma migrate deploy`                                          |

```bash
DATABASE_URL="postgresql://postgres.<ref>:<senha>@aws-0-<regiao>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.<ref>:<senha>@aws-0-<regiao>.pooler.supabase.com:5432/postgres"
```

> **Por que duas.** O pooler em modo _transaction_ não suporta advisory locks nem DDL longo — migrations falham através dele. O schema declara `directUrl` justamente para o Prisma usar a conexão em modo session só nas migrations ([`schema.prisma`](../apps/api/prisma/schema.prisma)). Sem `DIRECT_URL` definida, o Prisma CLI recusa a rodar.
>
> **Use o host do pooler nas duas.** O host direto `db.<ref>.supabase.co` é só IPv6, e o Railway não sai por IPv6 — a migration falharia no pre-deploy.
>
> **`connection_limit=1`** evita estourar o limite de conexões do plano quando a plataforma escala réplicas.

## 3. API no Railway

> **Sem `railway.json`.** O Config as Code do Railway foi descontinuado (serviços criados depois de 2026-08-28 não podem usá-lo, e os arquivos existentes param de valer em 2026-12-01). Toda a configuração do serviço fica **no painel**, como abaixo.

1. Novo projeto → serviço da API. Se o serviço for criado a partir do repositório (o Railway detecta os 3 apps do monorepo — apague os de `admin` e `site`), **desconecte o repo** depois (Settings → Source → Disconnect): o deploy é manual pelo GitHub Actions (§4.1, ADR-029).
2. **Settings** do serviço:

| Seção  | Campo                | Valor                                                                                          |
| ------ | -------------------- | ---------------------------------------------------------------------------------------------- |
| Source | Root Directory       | **vazio** (raiz do repo — o Dockerfile precisa do `pnpm-lock.yaml` e do workspace)             |
| Build  | Builder              | **Dockerfile** (caminho pela variável `RAILWAY_DOCKERFILE_PATH`, passo 3)                      |
| Build  | Watch Paths          | vazio — com deploy manual, quem decide é quem dispara; senão o `railway up` pode pular o build |
| Deploy | Custom Start Command | vazio (usa o `CMD` do Dockerfile: `node apps/api/dist/main`)                                   |
| Deploy | Pre-deploy Command   | `./apps/api/node_modules/.bin/prisma migrate deploy --schema apps/api/prisma/schema.prisma`    |
| Deploy | Healthcheck Path     | `/health`                                                                                      |
| Deploy | Restart Policy       | On Failure, 10 tentativas                                                                      |
| Scale  | Região / réplicas    | região mais próxima do Supabase (ex.: US East para `us-east-*`); **1 réplica** (ADR-028)       |

> **Pre-deploy sem `pnpm`.** A imagem roda como o usuário `nestjs` (sem home), e o pnpm via corepack falha antes de executar o Prisma — o deploy cai em "Pre-deploy command failed" sem nenhuma saída. Chame o binário do Prisma direto, como acima. Restart `ON_FAILURE` com 10 tentativas: com uma instância só, desistir cedo deixaria a API fora do ar após uma queda curta do banco.

3. Variáveis de ambiente (aba **Variables** do serviço — o **Raw Editor** aceita colar em formato `.env`):

```bash
RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile
NODE_ENV=production
DATABASE_URL=...        # pooler :6543 (passo 2)
DIRECT_URL=...          # pooler :5432 (passo 2)
SESSION_SECRET=...      # openssl rand -base64 48
SESSION_COOKIE_DOMAIN=.<dominio>
PLATFORM_DOMAIN=<dominio>
CORS_ORIGINS=https://admin.<dominio>
APP_URL=https://admin.<dominio>
APP_ONBOARDING_URL=https://admin.<dominio>/onboarding
SITE_URL=https://<dominio>
REVALIDATE_SECRET=...   # mesmo valor no projeto do site na Vercel
SITE_API_SECRET=...     # mesmo valor no site; sem ele o rate limit público conta o servidor do site (ADR-027)
TRUST_PROXY_HOPS=1      # 2 se houver um proxy/CDN na frente do Railway
VERCEL_API_TOKEN=...    # domínios próprios dos clientes (§6) — opcional, mock sem ele
VERCEL_SITE_PROJECT_ID=...
VERCEL_TEAM_ID=...      # só se o projeto do site é de um time
```

O boot em produção exige só `DATABASE_URL`, `DIRECT_URL` (para a migration), `SESSION_SECRET` (≥ 32) e o par Stripe completo ou nenhum; o resto pode entrar depois.

4. Gerar o domínio público (Settings → Networking → **Generate Domain**, porta **8080** — a `PORT` que o Railway injeta) e apontar `api.<dominio>` para ele.
5. `PORT` é injetada pela plataforma — não defina.
6. Smoke test: `curl https://api.<dominio>/health` → `{"status":"ok","db":"up"}`.

> **Render como alternativa:** New → Web Service → Docker, `Dockerfile Path = apps/api/Dockerfile`, Health Check Path `/health`, e o mesmo comando de migração (Prisma direto, sem `pnpm`) em **Pre-Deploy Command**. As variáveis são idênticas.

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

**Wildcard (`*.<dominio>`):** é o que faz `imobiliaria-x.<dominio>` cair na vitrine do tenant — um registro cobre todos os tenants, então tenant novo não exige DNS nem deploy. A Vercel emite o certificado wildcard **por validação DNS**, então ela precisa controlar o desafio `_acme-challenge` da zona. Caminho recomendado — **DNS da plataforma na Vercel**:

1. Projeto do site → Settings → Domains → adicionar `<dominio>` e `*.<dominio>`.
2. No registrador (ex.: Registro.br), trocar os nameservers de `<dominio>` para `ns1.vercel-dns.com` e `ns2.vercel-dns.com`. A propagação leva até 24–48h.
3. Na Vercel (Team → Domains → `<dominio>`), criar só o que não é da Vercel: `api` (CNAME do Railway) e os registros de e-mail do Resend (§6). `admin`, a raiz e o wildcard a própria Vercel resolve ao adicionar os domínios nos projetos.
4. Conferir em Settings → Domains que o wildcard ficou válido.

> **Alternativa — manter o DNS em outro provedor** (Cloudflare, Registro.br…): em vez de trocar os nameservers, ative **Enable Vercel DNS** em Team → Domains → `<dominio>` e, no provedor, crie `_acme-challenge` **NS** → `ns1.vercel-dns.com` e `ns2.vercel-dns.com` (dois registros, delegam só a validação do certificado) e `*` **CNAME** → o valor que o painel mostrar (ex.: `cname.vercel-dns-0.com`). Tudo que aponta para a Vercel fica sem proxy (na Cloudflare, nuvem cinza). Não apague os `NS`: a Vercel usa para renovar o certificado.

O wildcard cobre **um nível** só (`x.<dominio>`, não `a.x.<dominio>`) — o slug do tenant nunca tem ponto, então basta.

### 4.1 Deploy manual pelo GitHub Actions (ADR-029)

Cada app tem seu workflow, disparado só à mão em **Actions → <workflow> → Run workflow** (ou `gh workflow run deploy-api.yml`), e só a partir do `main`:

| Workflow     | Arquivo                                                     | O que faz                                                                                                                                       |
| ------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Deploy API   | [`deploy-api.yml`](../.github/workflows/deploy-api.yml)     | `railway up --ci`: build pelo Dockerfile, migrations no pre-deploy, troca de versão após o `/health`; depois um smoke test se `API_URL` existir |
| Deploy Admin | [`deploy-admin.yml`](../.github/workflows/deploy-admin.yml) | `vercel pull` → `vercel build --prod` → `vercel deploy --prebuilt --prod`                                                                       |
| Deploy Site  | [`deploy-site.yml`](../.github/workflows/deploy-site.yml)   | idem, no projeto do site                                                                                                                        |

Os dois da Vercel usam o reutilizável [`_deploy-vercel.yml`](../.github/workflows/_deploy-vercel.yml). Os jobs rodam no environment `production` do GitHub — dá para exigir aprovação em **Settings → Environments**.

Configuração única em **Settings → Secrets and variables → Actions**:

| Tipo     | Nome                      | De onde vem                                                                                                                                    |
| -------- | ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| secret   | `RAILWAY_TOKEN`           | Railway → Project Settings → Tokens (Project Token do ambiente `production`)                                                                   |
| variable | `RAILWAY_SERVICE`         | nome do serviço da API no Railway                                                                                                              |
| variable | `API_URL`                 | opcional, `https://api.<dominio>` — habilita o smoke test                                                                                      |
| secret   | `VERCEL_TOKEN`            | vercel.com → Account Settings → Tokens                                                                                                         |
| secret   | `VERCEL_ORG_ID`           | `orgId` em `.vercel/project.json` após `vercel link` — o Team ID (`team_...`) se o projeto é de um time, o ID do usuário se é de conta pessoal |
| secret   | `VERCEL_ADMIN_PROJECT_ID` | projeto do admin → Settings → General → Project ID                                                                                             |
| secret   | `VERCEL_SITE_PROJECT_ID`  | projeto do site → Settings → General → Project ID                                                                                              |

As envs **dos apps** continuam nos painéis do Railway e da Vercel; os secrets acima só autorizam o deploy. A ordem num go-live é API → admin → site.

As CLIs têm **versão fixa** nos workflows (`vercel@…` em `_deploy-vercel.yml`, `@railway/cli@…` em `deploy-api.yml`): atualizar é um PR que troca a versão, seguido de um deploy de teste.

## 5. DNS (resumo)

| Registro          | Aponta para                                  |
| ----------------- | -------------------------------------------- |
| `<dominio>`       | Vercel (projeto site)                        |
| `*.<dominio>`     | Vercel (projeto site) — **todos os tenants** |
| `admin.<dominio>` | Vercel (projeto admin)                       |
| `api.<dominio>`   | CNAME para o domínio do serviço no Railway   |

Com o DNS na Vercel (caminho recomendado do §4), só o `api` e os registros de e-mail são criados à mão. Um registro específico (`admin`, `api`) vence o wildcard. Domínios próprios dos clientes **não** entram nesta zona — cada cliente aponta o dele (§6).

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

### Domínios próprios dos clientes (Vercel — ADR-030)

1. Token em vercel.com → Account Settings → Tokens, com escopo no time do projeto do site → `VERCEL_API_TOKEN` na API (Railway). É **outro** token, separado do `VERCEL_TOKEN` de deploy do GitHub Actions.
2. `VERCEL_SITE_PROJECT_ID` = Project ID do projeto do site (o mesmo valor do secret homônimo do GitHub, §4.1). `VERCEL_TEAM_ID` = Team ID (`team_...`) **só** se o projeto for de um time — aí é o mesmo valor do secret `VERCEL_ORG_ID`. Em conta pessoal, deixe vazio: o `VERCEL_ORG_ID` da CLI é o ID do usuário, que a REST API não aceita como `teamId`.
3. Fluxo: o ADMIN do tenant cadastra o domínio no painel → a API adiciona no projeto do site → o painel mostra os registros exatos (A na raiz ou CNAME em subdomínio, + TXT se o domínio já foi usado em outra conta da Vercel) → o cliente cria no DNS dele → "Verificar" consulta a Vercel (ACTIVE quando a posse está verificada e o DNS aponta, com certificado emitível).
4. **Limite:** o plano Hobby aceita 50 domínios por projeto — e o Hobby não permite uso comercial; para clientes pagantes use o Pro.

### Sentry (opcional)

`SENTRY_DSN` na API liga o report de erros 5xx.

## 7. Operação

- **Logs:** pino em JSON com request id; cookies e `authorization` redigidos. Railway/Vercel coletam stdout.
- **Health:** `GET /health` valida o banco — use no monitor de uptime (UptimeRobot/BetterStack).
- **Backups:** o Supabase faz backup diário automático (PITR nos planos pagos). **Teste a restauração ao menos uma vez** num projeto de staging e anote o RTO/RPO reais.
- **Escala:** a API roda em **uma instância** (ADR-028); o rate limit conta em memória.
- **Rotação de segredos:** trocar `SESSION_SECRET` desloga todo mundo (planeje a janela). Chaves de Stripe/R2/Resend giram sem downtime: troque a env e redeploy.
- **Migrations:** rodam no Pre-deploy Command do serviço; se uma falhar, o deploy aborta e a versão anterior continua servindo.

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
