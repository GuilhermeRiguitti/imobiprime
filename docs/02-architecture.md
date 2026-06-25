# 02 — Arquitetura

## 1. Visão geral

```
                       Internet
                          │
        ┌─────────────────┼──────────────────────┐
        │                 │                       │
   Landing/Site      Admin (SPA/SSR)         Cloudflare for SaaS
   (Next.js)         (Next.js)               (custom hostnames)
   Vercel            Vercel                        │
        │                 │                        │
        └────────┬────────┘                        │
                 ▼                                  ▼
            API (NestJS)  ◄───── resolve tenant por hostname
            Railway/Render
                 │
                 ▼
          PostgreSQL (Neon/Supabase) + Prisma
                 │
     Stripe (webhooks) ─┘   Storage (R2/Supabase)   Email (Resend/SES)
```

## 2. Monorepo (pnpm + Turborepo)

> ⚠️ **Divergência implementada (2026-06-24):** o diagrama abaixo descreve o **plano original**. O código adotou uma **API self-contained** — Prisma (schema/migrations/seed) e os contratos **Zod** vivem **dentro** de `apps/api`. **Não** existem `packages/db`, `packages/types` nem `packages/config`; `packages/` está reservado para um futuro `sdk` (client HTTP tipado) e `ui`. Ver **ADR-007**. Estrutura real em `CLAUDE.md` (raiz).

```
imobimaster/
├─ package.json            # raiz, workspaces + scripts turbo
├─ pnpm-workspace.yaml
├─ turbo.json
├─ tsconfig.base.json
├─ .env.example
├─ apps/
│  ├─ api/                 # NestJS + Prisma (servidor)
│  ├─ admin/              # Next.js — painel do tenant
│  └─ site/               # Next.js — vitrine pública (multi-tenant por hostname)
├─ packages/
│  ├─ db/                  # schema.prisma, client, migrations, seed
│  ├─ types/               # contratos/DTOs compartilhados (zod) entre api e fronts
│  ├─ ui/                  # design system compartilhado (botões, inputs, tema)
│  ├─ config/              # eslint, tsconfig, tailwind preset compartilhados
│  └─ sdk/                 # client tipado da API (fetch wrappers) p/ admin e site
└─ docs/
```

> **Por que `packages/types` com Zod:** valida runtime + gera tipos. API e fronts compartilham os mesmos schemas → menos divergência de contrato.

## 3. Apps

### apps/api (NestJS)
- Módulos: `auth`, `tenants`, `users`, `memberships`, `properties`, `listings`, `media`, `branding`, `marketing`, `leads`, `billing` (Stripe), `webhooks`, `domains`.
- Prisma como ORM. Guard global de tenant + RBAC. Validação com Zod/`class-validator`.
- Documentação OpenAPI (Swagger) automática.

### apps/admin (Next.js) — host única `admin.imobimaster.com.br`
- **Iniciado (2026-06-25).** Next 14 App Router + **shadcn/ui** + **react-hook-form** + **yup** + **react-imask** + **TanStack Query** + client `fetch` tipado (`credentials:'include'`).
- Autenticação por sessão (cookie) + **picker de imobiliária pós-login** (multi-tenant). RBAC no front espelha a matriz do backend — **apenas UX**; a API é o gate real.
- Telas prontas: login, onboarding, seletor de imobiliária, dashboard. A construir: imóveis, anúncios, equipe/permissões, branding, marketing/SEO, leads, billing (portal Stripe), domínio.

### apps/site (Next.js)
- **Resolve o tenant pelo hostname** (middleware). SSR/ISR para SEO.
- Lê branding + imóveis + config de marketing da API. Renderiza meta tags, tracking e formulários de lead dinamicamente.

## 4. Hospedagem (decisão tomada)
| Componente | Onde | Motivo |
|-----------|------|--------|
| Site | Vercel | SSR/ISR, edge, ótimo p/ SEO |
| Admin | Vercel | DX, deploy fácil |
| API (NestJS) | Railway ou Render | conexão persistente, sem cold start crítico, Prisma estável |
| Postgres | Neon ou Supabase | free tier, PgBouncer/pooling |
| Domínios custom | Cloudflare for SaaS | custom hostnames com SSL automático, free até ~100 |
| Storage | Cloudflare R2 / Supabase Storage | barato, S3-compatible |
| Email | Resend ou Amazon SES | transacional (onboarding, leads) |

## 5. Decisões de arquitetura (ADRs resumidas)
- **ADR-001 — NestJS fora da Vercel:** serverless degrada NestJS (cold start, pool). API dedicada em Railway/Render. *Consequência:* CORS + auth entre domínios; dois ambientes de deploy.
- **ADR-002 — Tenant resolvido por hostname:** `site` lê o `Host` e busca o tenant. *Alternativa rejeitada:* path-based (`/t/slug`) — pior para SEO/marca.
- **ADR-003 — Provisionamento só por webhook Stripe:** nunca na página de sucesso. *Consequência:* idempotência obrigatória.
- **ADR-004 — Branding em DB, não em código:** config por tenant servida via API; site aplica via CSS variables. *Consequência:* cache/revalidação ao salvar branding.
- **ADR-005 — Cloudflare for SaaS p/ domínios:** evita custo por domínio e dá SSL automático. *Alternativa:* Vercel Domains API (mais cara/limitada em escala).
- **ADR-006 — Isolamento por `tenantId` no app layer no MVP; Postgres RLS na fase 2.**
- **ADR-007 — API self-contained (substitui o split `packages/db|types|config`):** Prisma e contratos Zod moram dentro de `apps/api`; abrir a API = ver todo o backend. *Consequência:* quando os frontends existirem, os contratos serão compartilhados via `packages/sdk` (HTTP tipado), nunca importando internals do backend. *Motivo:* simplicidade e coesão no MVP de um backend único.
- **ADR-008 — Auth por sessão em cookie (iron-session), não JWT:** guard global secure-by-default exige sessão em toda rota (exceções via `@Public()`); senhas com argon2id. *Alternativa rejeitada:* JWT access+refresh (arquivos de strategy chegaram a existir, mas não estão em uso). *Consequência:* cookie compartilhado entre api/app/landing (`SESSION_COOKIE_DOMAIN`); CORS com `credentials: true`.
- **ADR-009 — Painel admin em host única + seletor de tenant pós-login:** o subdomínio do tenant é o **site público**; o admin fica em `admin.imobimaster.com.br` (login 1x → cookie no domínio raiz → picker das memberships → `activeTenantId` na sessão). *Alternativa rejeitada:* admin por-subdomínio (`{slug}.../admin`) — exigiria fundir site+admin no mesmo host. *Gate de segurança:* sempre o `Membership`.
- **ADR-010 — RBAC com 4 cargos:** 3 hierárquicos (ADMIN > MODERADOR > EDITOR) + MARKETING (especialista lateral). Substitui os 5 papéis originais. Matriz em [10](10-security.md).
- **ADR-011 — Domínio configurável (`PLATFORM_DOMAIN`):** o domínio de produção não é hardcoded (codinome do projeto/escopo npm = `@imobimaster`; domínio via env). Usado em CORS e na geração do subdomínio no onboarding.

> Para registrar ADRs formais use a skill `engineering:architecture`.

## 6. Ambientes
- `local` (docker-compose: postgres) · `staging` · `production`.
- Variáveis em `.env` por app; segredos no provedor (Railway/Vercel). Ver [10](10-security.md).
