# ImobiMaster — Documentação do Projeto

SaaS multi-tenant para imobiliárias, com foco em **anúncio de imóveis**, **captação de leads** e **marketing**. Cada imobiliária (tenant) tem seu site público customizável (cores, fontes, logos, banners), um painel administrativo e cobrança por assinatura via Stripe.

## Índice

| Doc | Conteúdo |
|-----|----------|
| [01 — PRD / Visão de Produto](01-prd.md) | Problema, proposta de valor, personas, escopo MVP, métricas |
| [02 — Arquitetura](02-architecture.md) | Monorepo, apps, stack, hospedagem, decisões (ADRs resumidas) |
| [03 — Prompt-Mestre](03-master-prompt.md) | Prompt ideal e reutilizável para gerar/evoluir o sistema |
| [04 — Modelo de Dados](04-data-model.md) | Entidades, relações, esquema Prisma de referência |
| [05 — Billing / Stripe](05-stripe-billing.md) | Fluxo de assinatura, webhooks, provisionamento, idempotência |
| [06 — Multi-tenancy & Domínios](06-multitenancy-domains.md) | Resolução de tenant, subdomínio, domínio próprio, isolamento |
| [07 — Roadmap](07-roadmap.md) | Fases, milestones, critérios de "pronto" |
| [08 — TODOs](08-todos.md) | Backlog acionável por épico |
| [09 — Compliance & LGPD](09-compliance-lgpd.md) | Papéis (controlador/operador), bases legais, DPA, direitos, retenção |
| [10 — Segurança](10-security.md) | AuthN/Z, RBAC, segredos, hardening, checklist OWASP |
| [11 — Módulo de Marketing/SEO](11-marketing-seo-module.md) | SEO dinâmico, tracking, consentimento, captação de leads |

## Stack (resumo)

- **Monorepo:** pnpm + Turborepo
- **API:** NestJS + Prisma + PostgreSQL (Neon/Supabase), hospedada em Railway/Render
- **Site público:** Next.js (App Router) — Vercel
- **Admin:** Next.js (App Router) — Vercel
- **Pagamentos:** Stripe (Pricing Table + Checkout + Webhooks)
- **Domínios custom:** Cloudflare for SaaS (custom hostnames)
- **Storage de assets:** Cloudflare R2 / Supabase Storage / UploadThing
- **Auth:** JWT (access+refresh) ou Auth.js — ver [10](10-security.md)

## Status

`EM DESENVOLVIMENTO` (atualizado 2026-06-24).

- **`apps/api` (NestJS + Prisma):** estruturada, com todos os módulos do MVP implementados (auth, users, tenants, memberships, billing, webhooks, onboarding, email, properties, leads, branding, domains, marketing). Falta gerar a primeira migração Prisma.
- **`apps/admin` (Next.js):** não iniciado.
- **`apps/site` (Next.js, multi-tenant por hostname):** não iniciado.
- **`packages/`:** vazio — ver divergência sobre o split de packages em [02](02-architecture.md).

> **Divergências doc ↔ código:** alguns docs ainda descrevem o plano original (split `packages/db|types|config` e auth via JWT). O código adotou uma **API self-contained** (Prisma e contratos Zod dentro de `apps/api`) e **auth por sessão em cookie (iron-session)**. Ver [02 — Arquitetura](02-architecture.md) e o `CLAUDE.md` na raiz. Mantenha esta documentação alinhada ao código conforme for evoluindo.
