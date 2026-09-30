# ImobiMaster — Documentação do Projeto

SaaS multi-tenant para imobiliárias, com foco em **anúncio de imóveis**, **captação de leads** e **marketing**. Cada imobiliária (tenant) tem seu site público customizável (cores, fontes, logos, banners), um painel administrativo e cobrança por assinatura via Stripe.

## Índice

| Doc                                                         | Conteúdo                                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [01 — PRD / Visão de Produto](01-prd.md)                    | Problema, proposta de valor, personas, escopo MVP, métricas                   |
| [02 — Arquitetura](02-architecture.md)                      | Monorepo, apps, stack, hospedagem, decisões (ADRs resumidas)                  |
| [03 — Prompt-Mestre](03-master-prompt.md)                   | Prompt ideal e reutilizável para gerar/evoluir o sistema                      |
| [04 — Modelo de Dados](04-data-model.md)                    | Entidades, relações, esquema Prisma de referência                             |
| [05 — Billing / Stripe](05-stripe-billing.md)               | Fluxo de assinatura, webhooks, provisionamento, idempotência                  |
| [06 — Multi-tenancy & Domínios](06-multitenancy-domains.md) | Resolução de tenant, subdomínio, domínio próprio, isolamento                  |
| [07 — Roadmap](07-roadmap.md)                               | Fases, milestones, critérios de "pronto"                                      |
| [08 — TODOs](08-todos.md)                                   | Backlog acionável por épico                                                   |
| [09 — Compliance & LGPD](09-compliance-lgpd.md)             | Papéis (controlador/operador), bases legais, DPA, direitos, retenção          |
| [10 — Segurança](10-security.md)                            | AuthN/Z, RBAC, segredos, hardening, checklist OWASP                           |
| [11 — Módulo de Marketing/SEO](11-marketing-seo-module.md)  | SEO dinâmico, tracking, consentimento, captação de leads                      |
| [12 — Deploy & Runbook](12-deploy-runbook.md)               | Deploy em produção, integrações reais (Stripe/R2/Resend/Cloudflare), operação |

## Stack (resumo)

- **Monorepo:** pnpm + Turborepo
- **API:** NestJS + Prisma + PostgreSQL (**Supabase**), hospedada no **Railway** (imagem Docker)
- **Site público:** Next.js (App Router) — Vercel
- **Admin:** Next.js (App Router) — Vercel
- **Pagamentos:** Stripe (Pricing Table + Checkout + Webhooks)
- **Domínios custom:** Cloudflare for SaaS (custom hostnames)
- **Storage de assets:** Cloudflare R2 / Supabase Storage / UploadThing
- **Auth:** sessão em cookie (**iron-session**), secure-by-default — ver [10](10-security.md)

## Status

`MVP CODE-COMPLETE — PRÉ-PRODUÇÃO` (atualizado 2026-09-29). Backend, admin e site completos e testados (unit + e2e de isolamento + CI verde). Desde 2026-07-09: white-label por tokens e templates (ADR-020/021), contratos OpenAPI (ADR-022), domínio canônico + 301 (ADR-023) e carência de inadimplência (ADR-024). Pendências para go-live: validação das integrações com credenciais reais (Stripe/R2/Cloudflare — ver [12 — Deploy & Runbook](12-deploy-runbook.md)), landing com Pricing Table e pendências jurídicas de LGPD (rascunhos em [`legal/`](legal/)).

- **`apps/api` (NestJS + Prisma):** estruturada, com todos os módulos do MVP implementados (auth, users, tenants, memberships, billing, webhooks, onboarding, email, properties, leads, branding, domains, marketing). Migrations Prisma geradas (init 2026-06-26 + incrementais). Hardening 2026-07-08: leads público validado/anti-spam, e-mails com escape de HTML, webhook Stripe idempotente (claim-first), convites e reset de senha funcionais (`ActionToken`), validação de env no boot (Zod), health check com DB.
- **`apps/admin` (Next.js):** completo para o MVP (2026-07-08) — host `admin.imobimaster.com.br`. Next 14 App Router + shadcn/ui + RHF/yup + TanStack Query. Telas: login (+ esqueci/reset de senha), onboarding, aceite de convite, seletor de imobiliária, dashboard com RBAC, **imóveis** (CRUD + mídia com upload presigned), **leads** (filtros + pipeline), **equipe** (convites + cargos), **marketing/SEO**, **domínios**, **assinatura** (portal Stripe), **configurações** e **branding** (preview ao vivo + upload de logos).
- **`apps/site` (Next.js, multi-tenant por hostname):** completo para o MVP (2026-07-08) — resolve tenant pelo Host, branding por tokens derivados com contraste calculado (ADR-020), templates plugáveis (ADR-021), host canônico + 301 (ADR-023), home + `/imoveis` (filtros/busca/paginação SSR) + detalhe com `generateMetadata`/OG/**JSON-LD RealEstateListing**, `sitemap.xml`/`robots.txt` dinâmicos, **ISR** (60s + webhook `/api/revalidate` chamado pela API), **banner de consentimento LGPD** com GA4/GTM/Pixel condicionais (GTM-first), lead form com labels/UTM/honeypot, `next/image` com hosts restritos.
- **`packages/`:** vazio — ver divergência sobre o split de packages em [02](02-architecture.md).

> **Divergências doc ↔ código:** alinhados em 2026-06-25 (auth por **sessão iron-session**, **API self-contained**, **4 cargos** ADMIN/MODERADOR/EDITOR/MARKETING, topologia de domínios admin/site). O único doc mantido como **plano original/histórico** é [03 — Prompt-Mestre](03-master-prompt.md) (ainda descreve JWT e split de packages). Estrutura real no `CLAUDE.md` (raiz).
