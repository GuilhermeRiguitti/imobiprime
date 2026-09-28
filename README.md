# ImobiMaster

SaaS **multi-tenant** para imobiliárias: anúncio de imóveis, captação de leads e marketing. Cada imobiliária é um **tenant** (1 assinatura Stripe = 1 tenant), com site público próprio, painel admin e cobrança por assinatura.

> **Nota para agentes de IA:** as regras de arquitetura, convenções e o guia de contribuição vivem em [`CLAUDE.md`](CLAUDE.md) e em [`docs/`](docs/). Este README foca em **como instalar e rodar** o sistema localmente.

## Stack

- **Monorepo:** pnpm + Turborepo (Node ≥ 20, pnpm ≥ 9)
- **API:** NestJS 10 + Prisma 5 + PostgreSQL — auth por sessão em cookie (iron-session) + argon2id, validação com class-validator
- **Frontends:** Next.js (App Router) — `admin` (painel) e `site` (vitrine pública)
- **Serviços:** Stripe (pagamentos) · Resend (email) · Cloudflare R2 (storage de mídia)

## Estrutura do monorepo

```
apps/
├─ api/     NestJS + Prisma — backend inteiro (schema, migrations e seed dentro da API)
├─ admin/   Next.js — painel do tenant (porta 3002)
└─ site/    Next.js — vitrine pública, multi-tenant por hostname (porta 3000)
packages/   (reservado — futuramente packages/sdk, packages/ui)
```

## Pré-requisitos

- **Node** ≥ 20 e **pnpm** ≥ 9 (`corepack enable` para usar a versão fixada no `packageManager`)
- **Docker** + Docker Compose (só para Postgres e Redis locais)

## Setup inicial

```bash
cp .env.example .env             # raiz: config da API
cp apps/api/.env.example apps/api/.env    # o Prisma CLI lê deste arquivo
pnpm install
pnpm infra:up                    # Postgres + Redis em container
pnpm --filter @imobimaster/api db:migrate   # aplica as migrations
pnpm --filter @imobimaster/api db:seed      # opcional: tenant demo
```

Preencha ao menos `DATABASE_URL`, `DIRECT_URL` e `SESSION_SECRET` (≥32 chars — `openssl rand -base64 32`). Stripe, Resend, R2 e Cloudflare podem ficar vazios: cada integração cai em **modo mock** sem credenciais.

## Como rodar

**As três aplicações rodam no host**; o Docker cuida apenas de Postgres e Redis. Um comando sobe tudo:

```bash
pnpm infra:up      # Postgres + Redis (uma vez; fica de pé entre sessões)
pnpm dev           # api (3001) + admin (3002) + site (3000) em watch
```

Se quiser subir só uma parte: `pnpm dev:api` ou `pnpm dev:web` (admin + site).

> **Por que no host?** Hot-reload nativo, debugger do editor conectando direto no processo e um só lugar onde as portas moram. A imagem Docker da API (`apps/api/Dockerfile`) existe para **produção** — é ela que o Railway/Render constrói.

## Portas

| App                           | Porta    | URL                                                                         |
| ----------------------------- | -------- | --------------------------------------------------------------------------- |
| `apps/site` (vitrine pública) | **3000** | http://localhost:3000                                                       |
| `apps/api` (NestJS)           | **3001** | http://localhost:3001/api/v1 · Swagger em `/docs` · OpenAPI em `/docs-yaml` |
| `apps/admin` (painel)         | **3002** | http://localhost:3002                                                       |

## Scripts principais (da raiz)

O Turborepo orquestra os apps. Rodar da raiz executa a task em todos os pacotes do workspace que a possuem.

| Script                          | O que faz                                                                |
| ------------------------------- | ------------------------------------------------------------------------ |
| `pnpm dev`                      | Sobe **todos** os apps em watch (api + admin + site)                     |
| `pnpm dev:api` / `pnpm dev:web` | Sobe só a API / só os frontends                                          |
| `pnpm build`                    | Build de todos os apps                                                   |
| `pnpm lint`                     | Typecheck (`tsc --noEmit`) em todos                                      |
| `pnpm test` / `pnpm test:e2e`   | Testes (jest)                                                            |
| `pnpm format`                   | Prettier                                                                 |
| `pnpm generate:api`             | Gera os tipos do site a partir do OpenAPI da API (precisa da API no ar)  |
| `pnpm generate:api:check`       | Falha se os tipos gerados estiverem desatualizados (roda no CI, offline) |
| `pnpm db:generate`              | `prisma generate`                                                        |
| `pnpm db:migrate`               | `prisma migrate dev` (cria/aplica migrations em dev)                     |
| `pnpm db:migrate:deploy`        | `prisma migrate deploy` (prod)                                           |
| `pnpm db:seed`                  | Popula o banco                                                           |
| `pnpm db:studio`                | Abre o Prisma Studio                                                     |

### Infraestrutura local (Docker)

| Script                         | O que faz                     |
| ------------------------------ | ----------------------------- |
| `pnpm infra:up` / `infra:down` | Sobe/derruba Postgres + Redis |
| `pnpm infra:logs`              | Logs dos containers           |

### Scripts escopados na API

```bash
pnpm --filter @imobimaster/api dev          # nest start --watch
pnpm --filter @imobimaster/api lint         # tsc --noEmit (typecheck)
pnpm --filter @imobimaster/api test         # jest
pnpm --filter @imobimaster/api db:studio    # prisma studio
pnpm --filter @imobimaster/api db:reset     # prisma migrate reset
```

## Serviços de infraestrutura

Todas as integrações externas são **env-gated**: sem credenciais elas caem num modo mock que mantém o fluxo funcionando (ADR-017).

| Serviço                 | Uso                                       | Sem credencial…                                                  |
| ----------------------- | ----------------------------------------- | ---------------------------------------------------------------- |
| **PostgreSQL**          | Banco principal (Prisma)                  | **obrigatório**                                                  |
| **Redis**               | Rate limiting distribuído (`REDIS_URL`)   | throttler usa memória local — ok em instância única              |
| **Stripe**              | Assinaturas + provisionamento via webhook | use `POST /onboarding/dev/mock-checkout` para testar sem gateway |
| **Resend**              | E-mails transacionais                     | e-mails são apenas logados no console                            |
| **Cloudflare R2**       | Upload de mídia                           | URLs de placeholder (picsum), sem upload real                    |
| **Cloudflare for SaaS** | Domínios próprios dos clientes            | cadastro funciona; verificação fica em `VERIFYING`               |
| **Sentry**              | Report de erros 5xx                       | desativado                                                       |

## Variáveis de ambiente

Todas documentadas em [`.env.example`](.env.example). Mínimo local: `DATABASE_URL`, `DIRECT_URL` e `SESSION_SECRET`. Em produção o boot **falha de propósito** se `DATABASE_URL` ou `SESSION_SECRET` faltarem ([`env.validation.ts`](apps/api/src/config/env.validation.ts)).

## Produção

API em container (Railway/Render), frontends na Vercel, Postgres no Supabase. O passo a passo completo — incluindo as duas URLs do Supabase e a ativação de cada integração — está em [`docs/12-deploy-runbook.md`](docs/12-deploy-runbook.md).

## Documentação

O projeto é orientado por documentação em [`docs/`](docs/) — PRD, arquitetura/ADRs, modelo de dados, billing, multi-tenancy, roadmap, segurança e LGPD. Comece por [`docs/README.md`](docs/README.md).
