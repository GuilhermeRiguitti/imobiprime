# ImobiMaster

SaaS **multi-tenant** para imobiliárias: anúncio de imóveis, captação de leads e marketing. Cada imobiliária é um **tenant** (1 assinatura Stripe = 1 tenant), com site público próprio, painel admin e cobrança por assinatura.

> **Nota para agentes de IA:** as regras de arquitetura, convenções e o guia de contribuição vivem em [`CLAUDE.md`](CLAUDE.md) e em [`docs/`](docs/). Este README foca em **como instalar e rodar** o sistema localmente.

## Stack

- **Monorepo:** pnpm + Turborepo (Node ≥ 20, pnpm ≥ 9)
- **API:** NestJS 10 + Prisma 5 + PostgreSQL — auth por sessão em cookie (iron-session) + argon2id, validação com Zod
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
- **Docker** + Docker Compose (para Postgres/Redis e, opcionalmente, a API)

## Setup inicial

```bash
cp .env.example .env    # preencher DATABASE_URL, SESSION_SECRET (≥32 chars), STRIPE_*, RESEND_*, etc.
pnpm install
pnpm --filter @imobimaster/api db:generate
pnpm --filter @imobimaster/api db:migrate   # cria/aplica migrations no Postgres
```

> A primeira migração precisa ser gerada com `db:migrate` antes que `migrate:deploy` (prod) tenha o que aplicar.

## Como rodar (dois fluxos)

A API pode rodar **no container** (paridade com produção) ou **no host**. Escolha um fluxo — **não misture os dois**, pois ambos ocupam a porta 3001.

### Fluxo A — API no container (recomendado)

Docker sobe `postgres + redis + api`; os frontends rodam no host.

```bash
pnpm docker:up     # postgres + redis + API (hot-reload) na :3001
pnpm dev:web       # sobe SÓ os frontends: admin (3002) + site (3000)
```

### Fluxo B — tudo no host

Docker sobe só a infraestrutura; os 3 apps rodam no host.

```bash
pnpm infra:up      # SÓ postgres + redis
pnpm dev           # sobe os 3 apps (api + admin + site) em watch
```

> ⚠️ `pnpm docker:up` (API no container) + `pnpm dev` (API no host) brigam pela 3001. Use `dev:web` com o container **ou** `dev` com `infra:up`.

## Portas

| App | Porta | URL |
|-----|-------|-----|
| `apps/site` (vitrine pública) | **3000** | http://localhost:3000 |
| `apps/api` (NestJS) | **3001** | http://localhost:3001/api/v1 · Swagger em `/api/docs` |
| `apps/admin` (painel) | **3002** | http://localhost:3002 |

## Scripts principais (da raiz)

O Turborepo orquestra os apps. Rodar da raiz executa a task em todos os pacotes do workspace que a possuem.

| Script | O que faz |
|--------|-----------|
| `pnpm dev` | Sobe **todos** os apps em watch (api + admin + site) |
| `pnpm dev:web` | Sobe só os frontends (admin + site) — use com `docker:up` |
| `pnpm build` | Build de todos os apps |
| `pnpm lint` | Typecheck (`tsc --noEmit`) em todos |
| `pnpm test` / `pnpm test:e2e` | Testes (jest) |
| `pnpm format` | Prettier |
| `pnpm db:generate` | `prisma generate` |
| `pnpm db:migrate` | `prisma migrate dev` (cria/aplica migrations em dev) |
| `pnpm db:migrate:deploy` | `prisma migrate deploy` (prod) |
| `pnpm db:seed` | Popula o banco |
| `pnpm db:studio` | Abre o Prisma Studio |

### Docker

| Script | O que faz |
|--------|-----------|
| `pnpm infra:up` / `infra:down` | Sobe/derruba **só** postgres + redis |
| `pnpm docker:up` / `docker:down` | Sobe/derruba postgres + redis + **API** |
| `pnpm docker:logs` | Logs dos containers |
| `pnpm docker:prod` / `docker:prod:down` | Ambiente de produção (`docker-compose.prod.yml`) |

### Scripts escopados na API

```bash
pnpm --filter @imobimaster/api dev          # nest start --watch
pnpm --filter @imobimaster/api lint         # tsc --noEmit (typecheck)
pnpm --filter @imobimaster/api test         # jest
pnpm --filter @imobimaster/api db:studio    # prisma studio
pnpm --filter @imobimaster/api db:reset     # prisma migrate reset
```

## Serviços de infraestrutura

| Serviço | Uso | Obrigatório em dev? |
|---------|-----|---------------------|
| **PostgreSQL** | Banco principal (Prisma) | **Sim** |
| **Redis** | Provisionado para rate limiting / sessões **futuras** — hoje **não é usado pelo código** (throttler é in-memory, sessão é cookie iron-session) | Não |
| **Stripe** | Pagamentos e provisionamento de tenant via webhook | Só para fluxos de billing |
| **Resend** | Envio de email | Só para fluxos de email |
| **Cloudflare R2** | Storage de mídia — sem credenciais, roda em **modo MOCK** (URLs de placeholder, sem upload real) | Não |

## Variáveis de ambiente

Todas documentadas em [`.env.example`](.env.example). Mínimo para subir a API localmente: `DATABASE_URL` e `SESSION_SECRET` (≥ 32 caracteres — gere com `openssl rand -base64 32`). Stripe, Resend e R2 podem ficar em branco/mock enquanto você não usa esses fluxos.

## Documentação

O projeto é orientado por documentação em [`docs/`](docs/) — PRD, arquitetura/ADRs, modelo de dados, billing, multi-tenancy, roadmap, segurança e LGPD. Comece por [`docs/README.md`](docs/README.md).
