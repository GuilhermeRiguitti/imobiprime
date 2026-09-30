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

> **Divergência residual:** docs alinhados ao código em 2026-09-29 (`README`, `02`, `04`–`08`, `10`, `12`). O [`docs/03-master-prompt.md`](docs/03-master-prompt.md) é **histórico por design** (tem banner explicando as divergências: JWT, split de packages, 5 roles). Ao tocar em áreas documentadas, continue alinhando a doc ao código.

## O que é o projeto

**ImobiMaster** — SaaS **multi-tenant** para imobiliárias: anúncio de imóveis, captação de leads e marketing. Cada imobiliária é um **tenant**; 1 assinatura Stripe = 1 tenant; multi-usuário com **RBAC** (ADMIN/MODERADOR/EDITOR/MARKETING — matriz em [`docs/10-security.md`](docs/10-security.md)). Cada tenant tem site público com branding próprio, painel admin e cobrança por assinatura.

Visão de produto e escopo em [`docs/01-prd.md`](docs/01-prd.md).

## Estado atual (verifique antes de assumir)

- **`apps/api` (NestJS + Prisma):** completa para o MVP — todos os módulos (auth, users, tenants, memberships, billing + limites de plano, webhooks, onboarding, email, tokens, properties, media, leads, branding, domains + Cloudflare, marketing, public, metrics, platform, revalidate). Testes unitários + e2e de isolamento; CI no GitHub Actions.
- **`apps/admin` (Next.js):** completo para o MVP — login/convite/reset, picker, dashboard com métricas, imóveis + mídia, leads, equipe, marketing/SEO, domínios, assinatura, configurações, branding com upload, painel `/platform` (super-admin).
- **`apps/site` (Next.js, multi-tenant por hostname):** completo para o MVP — vitrine + busca com filtros + detalhe com SEO/JSON-LD, sitemap/robots dinâmicos, ISR + webhook de revalidação, banner de consentimento + tracking condicional, lead form com UTM/honeypot. **Branding por tokens derivados com contraste calculado (ADR-020)** — não use cor literal do Tailwind na vitrine. **Aparência vive em `src/templates/<nome>/` (ADR-021)**, resolvida por `Branding.template`; as páginas em `app/` só cuidam de dados, SEO e composição.
- **`packages/`:** vazio (futuramente `packages/sdk` — client HTTP tipado; até lá, os tipos dos frontends espelham `apps/api/src/contracts`).
- **Integrações mock-first:** Stripe, R2, Resend, Cloudflare, Redis e Sentry ativam por env — guia em [`docs/12-deploy-runbook.md`](docs/12-deploy-runbook.md).

> Estado fino (o que está feito por épico/fase) vive em [`docs/07-roadmap.md`](docs/07-roadmap.md) e [`docs/08-todos.md`](docs/08-todos.md) — alinhados ao código em 2026-09-29. Mantenha-os atualizados conforme for fechando itens.

## Arquitetura importante

### API self-contained (decisão firmada)

`apps/api` **É todo o backend**. Prisma (schema, migrations, seed) e contratos vivem **dentro** da API — **não** há `packages/db`, `packages/types` ou `packages/config`. Abrir `apps/api` = ver o backend inteiro.

```
apps/api/
├─ prisma/schema.prisma   ← schema, migrations e seed moram aqui
├─ prisma/seed.ts
└─ src/
   ├─ contracts/          ← DTOs class-validator + DTOs de resposta (ADR-022)
   ├─ prisma/             ← PrismaService (DI)
   ├─ common/             ← guards, decorators, filters, pipes
   ├─ config/
   ├─ modules/            ← um diretório por módulo de domínio
   └─ main.ts
```

- Prisma client/CLI são **dependencies diretas** de `apps/api` (em prod: `migrate deploy` + `generate` em runtime).
- **Migrations existem** em `apps/api/prisma/migrations/` (init 2026-06-26 + incrementais). Mudou o schema? Gere/registre a migração no mesmo passo (`pnpm --filter @imobimaster/api db:migrate`).
- Imports usam `@prisma/client` (models / namespace `Prisma`) e `../../contracts` (DTOs).
- **DTO em controller é import de VALOR, nunca `import type`:** com `import type` o TS apaga o símbolo, `design:paramtypes` vira `Object` e a validação é pulada **em silêncio**.
- Quando os frontends existirem, compartilhe contratos via **`packages/sdk`** (HTTP tipado) — **nunca** importando internals do backend.

### Multi-tenancy

- **Tenant resolvido por `hostname`** no site público; por header **`x-tenant-id`** na API.
- **Isolamento por `tenantId` em toda query** (fase 1, app layer). Postgres **RLS** fica para a fase 2.
- Guard de tenant em [`apps/api/src/common/guards/tenant.guard.ts`](apps/api/src/common/guards/tenant.guard.ts); RBAC em [`apps/api/src/common/guards/roles.guard.ts`](apps/api/src/common/guards/roles.guard.ts).
- Detalhes: [`docs/06-multitenancy-domains.md`](docs/06-multitenancy-domains.md).

### Autenticação (atenção — não é JWT)

- Auth **secure-by-default**: um `AuthGuard` global ([`apps/api/src/common/guards/auth.guard.ts`](apps/api/src/common/guards/auth.guard.ts)) exige sessão em **toda** rota. Rotas públicas são marcadas com o decorator **`@Public()`**.
- Sessão via **iron-session** (cookie `imobimaster_session`); o login abre a sessão, não emite token. Senhas com **argon2id**. **Não há Passport/JWT em lugar nenhum do código** — não assuma JWT ao mexer em auth.
- Tokens de uso único fora de sessão: `OnboardingToken` (pós-checkout) e `ActionToken` (convite de equipe, reset de senha — `modules/tokens/`).
- Ações sensíveis gravam `AuditLog` (ex.: `auth.login`, `auth.password_changed`, `auth.invite_accepted`).

### Billing / Stripe (cuidado aqui)

- Provisionamento de tenant acontece **SÓ via webhook idempotente** (`POST /webhooks/stripe`, raw body + verificação de assinatura). **Nunca** provisione na página de sucesso nem use `subscription_id` na URL.
- Onboarding pós-checkout via **token de uso único**.
- Idempotência por `event.id`. Detalhes: [`docs/05-stripe-billing.md`](docs/05-stripe-billing.md).

### Rotas-chave

- `GET /health` — sem prefixo.
- `POST /webhooks/stripe` — sem prefixo, raw body, verificação de assinatura.
- `GET /api/v1/public/site?host=` · `/public/properties` · `/public/properties/:id` — consumidos pelo `apps/site` (sem auth; resolvem tenant por hostname/slug). Todas devolvem `tenant.canonicalHost` (ADR-023).
- `GET /api/v1/public/canonical-host?host=` — consulta leve do `middleware.ts` do site para o redirect 301.
- `PATCH /api/v1/domains/:id/primary` — troca o domínio canônico (ADMIN, só ACTIVE).
- `GET /api/v1/tenants/public-config?hostname=` — config pública por hostname.
- `GET /api/v1/auth/me` · `/auth/memberships` · `POST /auth/select-tenant` — bootstrap + picker de tenant do admin.
- `POST /api/v1/onboarding/complete` — fluxo pós-checkout. `POST /api/v1/onboarding/dev/mock-checkout` — dev (sem Stripe).
- `POST /api/v1/billing/portal` — Stripe Customer Portal. O controller de billing é `@BillingExempt()`: é a única área que responde a tenant com carência vencida (ADR-024).

## Comandos e como rodar

Setup, fluxos de execução (API no container vs. host), portas e a lista completa de scripts estão no **[`README.md`](README.md)** da raiz. Detalhes que importam ao trabalhar no código:

- **Verificação rápida antes de concluir:** `pnpm --filter @imobimaster/api lint` — o script `lint` da API é `tsc --noEmit` (typecheck), **não** ESLint.
- **Dev roda no host:** `pnpm infra:up` (só Postgres + Redis em container) + `pnpm dev` (os 3 apps). O `apps/api/Dockerfile` é **exclusivo de produção** — não há imagem de dev.
- **Prisma lê `apps/api/.env`** (não o `.env` da raiz), porque o schema mora em `apps/api/prisma/`. Ao adicionar env usada pelo schema, atualize os dois arquivos.
- **Duas URLs de banco:** `DATABASE_URL` (pooler, runtime) e `DIRECT_URL` (direta, migrations) — exigência do Supabase; em dev as duas apontam para o mesmo Postgres local.
- **Testes:** `pnpm --filter @imobimaster/api test` (jest, `*.spec.ts` em `src/`) · `test:e2e` para `apps/api/test/`.

## Stack

- **Monorepo:** pnpm + Turborepo (Node ≥ 20, pnpm ≥ 9).
- **API:** NestJS 10 + Prisma 5 + PostgreSQL. Auth por **sessão em cookie (iron-session)** + hash de senha **argon2id**. Validação com **`class-validator` + `class-transformer`** (`ValidationPipe` global; ADR-022). Swagger/OpenAPI fora de produção em `/docs`, com `/docs-yaml` alimentando o `pnpm generate:api`. Helmet + CORS restrito + Throttler.
- **Email:** Resend.
- **Pagamentos:** Stripe.
- **Frontends (planejados):** Next.js (App Router) na Vercel — `admin` e `site`.
- **Hospedagem:** API no **Railway** (imagem Docker); Postgres no **Supabase** (pooler + direta); admin/site na **Vercel**; domínios via **Cloudflare for SaaS**; storage em Cloudflare R2. Passo a passo em [`docs/12-deploy-runbook.md`](docs/12-deploy-runbook.md).

## Convenções

- Cada módulo de domínio em `apps/api/src/modules/<nome>/` com `*.module.ts`, `*.controller.ts`, `*.service.ts`.
- Contratos/DTOs em [`apps/api/src/contracts/`](apps/api/src/contracts/) — reutilize-os, não duplique. Mudou um formato de RESPOSTA? Atualize o DTO em `contracts/responses.ts` e rode `pnpm generate:api`, senão o CI acusa drift.
- Enums de domínio são tupla `as const` + union (`ROLES`/`Role`), **não** `enum` do TS: os services passam literais direto ao Prisma.
- Toda query com dado de tenant **deve** ser escopada por `tenantId`.
- Acesso por billing se decide **só** em `common/billing-access.ts` (`billingAccess()`) — não compare `tenant.status` à mão em guard, serviço público ou front (ADR-024).
- Testes: `*.spec.ts` ao lado do código em `src/`; e2e em `apps/api/test/`.
- Idioma: docs e comunicação em **português**; código/identificadores em inglês.

## Próximos passos (ver [`docs/07-roadmap.md`](docs/07-roadmap.md) e [`docs/08-todos.md`](docs/08-todos.md))

1. `apps/admin` (Next.js — painel do tenant). _Completo (2026-07-08): login/onboarding/picker, imóveis + mídia, **leads**, **equipe (convites)**, **marketing/SEO**, **domínios**, **assinatura (portal Stripe)**, **configurações**, branding com upload; fluxos accept-invite/forgot/reset._
2. `apps/site` (Next.js — vitrine pública, multi-tenant por hostname). _Completo (2026-07-08): vitrine + `/imoveis` com filtros + detalhe com SEO/OG/JSON-LD, sitemap/robots dinâmicos, ISR (60s + webhook `/api/revalidate`), banner de consentimento + GA4/GTM/Pixel condicionais, captação de lead com UTM + honeypot._
3. `packages/sdk` (e `packages/ui`).
4. ~~Upload de mídia (Cloudflare R2).~~ ✅ implementado (presigned + fallback mock); falta validar com bucket real.
5. ~~Integração Cloudflare for SaaS (custom hostnames).~~ ✅ implementada + domínio principal/canonical/301 (ADR-023); falta validar com zona real.
6. Pendências do backlog: wildcard DNS, segundo template da vitrine, direitos do titular (LGPD) — ver `08-todos`.

## Índice da documentação

| Doc                                                                  | Conteúdo                                            |
| -------------------------------------------------------------------- | --------------------------------------------------- |
| [`docs/01-prd.md`](docs/01-prd.md)                                   | PRD / visão de produto, personas, escopo MVP        |
| [`docs/02-architecture.md`](docs/02-architecture.md)                 | Arquitetura, monorepo, stack, ADRs                  |
| [`docs/03-master-prompt.md`](docs/03-master-prompt.md)               | Prompt-mestre reutilizável                          |
| [`docs/04-data-model.md`](docs/04-data-model.md)                     | Modelo de dados / schema Prisma de referência       |
| [`docs/05-stripe-billing.md`](docs/05-stripe-billing.md)             | Billing, webhooks, provisionamento, idempotência    |
| [`docs/06-multitenancy-domains.md`](docs/06-multitenancy-domains.md) | Resolução de tenant, domínios, isolamento           |
| [`docs/07-roadmap.md`](docs/07-roadmap.md)                           | Fases e critérios de "pronto" (DoD)                 |
| [`docs/08-todos.md`](docs/08-todos.md)                               | Backlog acionável por épico                         |
| [`docs/09-compliance-lgpd.md`](docs/09-compliance-lgpd.md)           | LGPD: papéis, bases legais, DPA, direitos, retenção |
| [`docs/10-security.md`](docs/10-security.md)                         | AuthN/Z, RBAC, segredos, hardening, OWASP           |
| [`docs/11-marketing-seo-module.md`](docs/11-marketing-seo-module.md) | SEO dinâmico, tracking, consentimento, leads        |
| [`docs/12-deploy-runbook.md`](docs/12-deploy-runbook.md)             | Deploy em produção, integrações reais, operação     |
