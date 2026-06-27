# CLAUDE.md

Guia para o Claude Code (e qualquer agente) trabalhar neste repositório. Leia antes de mexer no código.

## ⚠️ Regra nº 1 — Documentação é fonte de verdade e DEVE ser mantida

Este projeto nasceu da documentação em [`docs/`](docs/). Sempre que você **implementar, alterar ou concluir** algo que esteja documentado, **atualize a doc no mesmo passo da mudança de código**:

- **Concluiu um item de [`docs/08-todos.md`](docs/08-todos.md)?** Marque `[x]`.
- **Avançou/completou uma fase de [`docs/07-roadmap.md`](docs/07-roadmap.md)?** Atualize o status/DoD.
- **Mudou modelo de dados, rota, fluxo de billing, multi-tenancy, segurança ou marketing?** Atualize a doc correspondente (`04`, `05`, `06`, `10`, `11`, etc.).
- **Tomou uma decisão de arquitetura nova ou divergiu de uma decisão antiga?** Registre em [`docs/02-architecture.md`](docs/02-architecture.md) (seção ADRs) — incluindo o motivo.
- **Mudou o `Status` geral do projeto?** Atualize [`docs/README.md`](docs/README.md).

Trate a doc desatualizada como um bug. Se você fizer algo documentado e **não** atualizar a doc, a tarefa não está pronta. Se houver divergência entre doc e código, **explicite-a** (não a deixe silenciosa) e proponha alinhar.

> **Divergência residual:** `README`, `02`, `07` e `08` já foram alinhados ao código (2026-06-24). Resta o [`docs/03-master-prompt.md`](docs/03-master-prompt.md), que ainda descreve o plano original (split `packages/db|types|config` e auth JWT) — é um prompt histórico/reutilizável e foi mantido de propósito. Ao tocar em áreas documentadas, continue alinhando a doc ao código.

## O que é o projeto

**ImobiMaster** — SaaS **multi-tenant** para imobiliárias: anúncio de imóveis, captação de leads e marketing. Cada imobiliária é um **tenant**; 1 assinatura Stripe = 1 tenant; multi-usuário com **RBAC** (ADMIN/MODERADOR/EDITOR/MARKETING — matriz em [`docs/10-security.md`](docs/10-security.md)). Cada tenant tem site público com branding próprio, painel admin e cobrança por assinatura.

Visão de produto e escopo em [`docs/01-prd.md`](docs/01-prd.md).

## Estado atual (verifique antes de assumir)

- **`apps/api` (NestJS + Prisma):** estruturada com todos os módulos do MVP implementados (auth, users, tenants, memberships, billing, webhooks, onboarding, email, properties, leads, branding, domains, marketing).
- **`apps/admin` (Next.js):** não iniciado.
- **`apps/site` (Next.js, multi-tenant por hostname):** não iniciado.
- **`packages/`:** vazio (futuramente `packages/sdk` — client HTTP tipado para os frontends).

> Estado fino (o que está feito por épico/fase) vive em [`docs/07-roadmap.md`](docs/07-roadmap.md) e [`docs/08-todos.md`](docs/08-todos.md) — já alinhados ao código em 2026-06-24. Mantenha-os atualizados conforme for fechando itens.

## Arquitetura importante

### API self-contained (decisão firmada)
`apps/api` **É todo o backend**. Prisma (schema, migrations, seed) e contratos vivem **dentro** da API — **não** há `packages/db`, `packages/types` ou `packages/config`. Abrir `apps/api` = ver o backend inteiro.

```
apps/api/
├─ prisma/schema.prisma   ← schema, migrations e seed moram aqui
├─ prisma/seed.ts
└─ src/
   ├─ contracts/index.ts  ← Zod schemas (substituiu packages/types)
   ├─ prisma/             ← PrismaService (DI)
   ├─ common/             ← guards, decorators, filters, pipes
   ├─ config/
   ├─ modules/            ← um diretório por módulo de domínio
   └─ main.ts
```

- Prisma client/CLI são **dependencies diretas** de `apps/api` (em prod: `migrate deploy` + `generate` em runtime).
- ⚠️ **Primeira migração ainda não foi gerada** — só o `schema.prisma` existe (sem `prisma/migrations/`). Rode `pnpm --filter @imobimaster/api db:migrate` para criá-la antes de assumir que `migrate deploy` tem o que aplicar.
- Imports usam `@prisma/client` (models / namespace `Prisma`) e `../../contracts` (Zod).
- Quando os frontends existirem, compartilhe contratos via **`packages/sdk`** (HTTP tipado) — **nunca** importando internals do backend.

### Multi-tenancy
- **Tenant resolvido por `hostname`** no site público; por header **`x-tenant-id`** na API.
- **Isolamento por `tenantId` em toda query** (fase 1, app layer). Postgres **RLS** fica para a fase 2.
- Guard de tenant em [`apps/api/src/common/guards/tenant.guard.ts`](apps/api/src/common/guards/tenant.guard.ts); RBAC em [`apps/api/src/common/guards/roles.guard.ts`](apps/api/src/common/guards/roles.guard.ts).
- Detalhes: [`docs/06-multitenancy-domains.md`](docs/06-multitenancy-domains.md).

### Autenticação (atenção — não é JWT)
- Auth **secure-by-default**: um `AuthGuard` global ([`apps/api/src/common/guards/auth.guard.ts`](apps/api/src/common/guards/auth.guard.ts)) exige sessão em **toda** rota. Rotas públicas são marcadas com o decorator **`@Public()`**.
- Sessão via **iron-session** (cookie `imobimaster_session`); o login abre a sessão, não emite token. Senhas com **argon2id**.
- Os arquivos `modules/auth/strategies/jwt*.ts` existem mas **não estão em uso** — o app não usa Passport/JWT. Não assuma JWT ao mexer em auth.
- Ações sensíveis gravam `AuditLog` (ex.: `auth.login`, `auth.password_changed`).

### Billing / Stripe (cuidado aqui)
- Provisionamento de tenant acontece **SÓ via webhook idempotente** (`POST /webhooks/stripe`, raw body + verificação de assinatura). **Nunca** provisione na página de sucesso nem use `subscription_id` na URL.
- Onboarding pós-checkout via **token de uso único**.
- Idempotência por `event.id`. Detalhes: [`docs/05-stripe-billing.md`](docs/05-stripe-billing.md).

### Rotas-chave
- `GET /health` — sem prefixo.
- `POST /webhooks/stripe` — sem prefixo, raw body, verificação de assinatura.
- `GET /api/v1/public/site?host=` · `/public/properties` · `/public/properties/:id` — consumidos pelo `apps/site` (sem auth; resolvem tenant por hostname/slug).
- `GET /api/v1/tenants/public-config?hostname=` — config pública por hostname.
- `GET /api/v1/auth/me` · `/auth/memberships` · `POST /auth/select-tenant` — bootstrap + picker de tenant do admin.
- `POST /api/v1/onboarding/complete` — fluxo pós-checkout. `POST /api/v1/onboarding/dev/mock-checkout` — dev (sem Stripe).
- `POST /api/v1/billing/portal` — Stripe Customer Portal.

## Comandos

Da raiz (Turborepo orquestra os apps):

```bash
pnpm install
pnpm dev                 # sobe apps em modo watch
pnpm build
pnpm lint
pnpm test
pnpm format
pnpm db:generate         # prisma generate
pnpm db:migrate          # prisma migrate dev
pnpm db:migrate:deploy   # prod
pnpm db:seed
```

Escopado na API (`pnpm --filter @imobimaster/api <script>`):

```bash
pnpm --filter @imobimaster/api dev          # nest start --watch
pnpm --filter @imobimaster/api lint         # tsc --noEmit
pnpm --filter @imobimaster/api test         # jest (*.spec.ts em src/)
pnpm --filter @imobimaster/api test:e2e
pnpm --filter @imobimaster/api db:studio    # prisma studio
pnpm --filter @imobimaster/api db:reset
```

> **Nota:** o script `lint` da API é `tsc --noEmit` (typecheck), não ESLint. Rode-o como verificação rápida antes de concluir.

### Subir o ambiente local

**Fluxo padrão (API no container — paridade com produção):** Docker sobe postgres + redis + API; os frontends (que em prod vão para a Vercel) rodam no host.

```bash
cp .env.example .env     # preencher DATABASE_URL, SESSION_SECRET (≥32 chars), STRIPE_*, RESEND_*, etc.
pnpm install
pnpm --filter @imobimaster/api db:generate
pnpm --filter @imobimaster/api db:migrate   # aplica no Postgres (mesmo banco do container)
pnpm docker:up           # postgres + redis + API (container, hot-reload) na 3001
pnpm dev:web             # sobe SÓ os frontends no host: admin(3002) + site(3000)
```

**Portas de dev** (cada app na sua — não colidem):

| App | Porta | Onde (padrão) | URL |
|-----|-------|----------------|-----|
| `apps/site` (vitrine pública) | **3000** | host (`dev:web`) | http://localhost:3000 |
| `apps/api` (NestJS) | **3001** | container (`docker:up`) | http://localhost:3001/api/v1 · Swagger em `/api/docs` |
| `apps/admin` (painel) | **3002** | host (`dev:web`) | http://localhost:3002 |

- Frontends chamam a API em `:3001` (`NEXT_PUBLIC_API_URL` no admin, `API_URL` no site). CORS da API libera `:3002` (admin) e `:3000` (site); URLs de onboarding/login apontam para o admin (`:3002`).
- O serviço `api` do compose lê o **`.env` da raiz** (`env_file`) e sobrescreve `DATABASE_URL`/`REDIS_URL` para a rede do Docker — por isso `cp .env.example .env` na raiz é necessário para esse fluxo.
- **Alternativa (tudo no host):** `pnpm infra:up` (só postgres+redis) + `pnpm dev` (sobe os 3 apps no host, API inclusa). ⚠️ **Não misture os dois fluxos:** `pnpm docker:up` (API no container) + `pnpm dev` (API no host) brigam pela 3001. Use `dev:web` com o container, ou `dev` com `infra:up`.
- `docker-compose.prod.yml` — prod (postgres + redis + migrate + api, multi-stage build; usa domínios, não portas localhost).

## Stack

- **Monorepo:** pnpm + Turborepo (Node ≥ 20, pnpm ≥ 9).
- **API:** NestJS 10 + Prisma 5 + PostgreSQL. Auth por **sessão em cookie (iron-session)** + hash de senha **argon2id**. Validação com **Zod** (pipe custom em `common/pipes`). Swagger/OpenAPI (só fora de produção, em `/api/docs`). Helmet + CORS restrito + Throttler.
- **Email:** Resend.
- **Pagamentos:** Stripe.
- **Frontends (planejados):** Next.js (App Router) na Vercel — `admin` e `site`.
- **Hospedagem:** API em Railway/Render; Postgres Neon/Supabase; site/admin na Vercel; domínios via **Cloudflare for SaaS**; storage em Cloudflare R2.

## Convenções

- Cada módulo de domínio em `apps/api/src/modules/<nome>/` com `*.module.ts`, `*.controller.ts`, `*.service.ts`.
- Contratos/DTOs em Zod em [`apps/api/src/contracts/index.ts`](apps/api/src/contracts/index.ts) — reutilize-os, não duplique schemas.
- Toda query com dado de tenant **deve** ser escopada por `tenantId`.
- Testes: `*.spec.ts` ao lado do código em `src/`; e2e em `apps/api/test/`.
- Idioma: docs e comunicação em **português**; código/identificadores em inglês.

## Próximos passos (ver [`docs/07-roadmap.md`](docs/07-roadmap.md) e [`docs/08-todos.md`](docs/08-todos.md))

1. `apps/admin` (Next.js — painel do tenant). _Em andamento: login/onboarding/picker, branding e **gestão de imóveis** (CRUD + mídia) prontos._
2. `apps/site` (Next.js — vitrine pública, multi-tenant por hostname). _Iniciado: vitrine + detalhe + branding; faltam filtros/ISR._
3. `packages/sdk` (e `packages/ui`).
4. ~~Upload de mídia (Cloudflare R2).~~ ✅ implementado (presigned + fallback mock); falta validar com bucket real.
5. Integração Cloudflare for SaaS (custom hostnames).

## Índice da documentação

| Doc | Conteúdo |
|-----|----------|
| [`docs/01-prd.md`](docs/01-prd.md) | PRD / visão de produto, personas, escopo MVP |
| [`docs/02-architecture.md`](docs/02-architecture.md) | Arquitetura, monorepo, stack, ADRs |
| [`docs/03-master-prompt.md`](docs/03-master-prompt.md) | Prompt-mestre reutilizável |
| [`docs/04-data-model.md`](docs/04-data-model.md) | Modelo de dados / schema Prisma de referência |
| [`docs/05-stripe-billing.md`](docs/05-stripe-billing.md) | Billing, webhooks, provisionamento, idempotência |
| [`docs/06-multitenancy-domains.md`](docs/06-multitenancy-domains.md) | Resolução de tenant, domínios, isolamento |
| [`docs/07-roadmap.md`](docs/07-roadmap.md) | Fases e critérios de "pronto" (DoD) |
| [`docs/08-todos.md`](docs/08-todos.md) | Backlog acionável por épico |
| [`docs/09-compliance-lgpd.md`](docs/09-compliance-lgpd.md) | LGPD: papéis, bases legais, DPA, direitos, retenção |
| [`docs/10-security.md`](docs/10-security.md) | AuthN/Z, RBAC, segredos, hardening, OWASP |
| [`docs/11-marketing-seo-module.md`](docs/11-marketing-seo-module.md) | SEO dinâmico, tracking, consentimento, leads |
