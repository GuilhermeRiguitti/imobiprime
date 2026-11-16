# ImobiMaster — Documentação do Projeto

SaaS multi-tenant para imobiliárias, com foco em **anúncio de imóveis**, **captação de leads** e **marketing**. Cada imobiliária (tenant) tem seu site público customizável (cores, fontes, logos, banners), um painel administrativo e cobrança por assinatura via Stripe.

## Índice

| Doc                                                         | Conteúdo                                                                      |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------- |
| [01 — PRD / Visão de Produto](01-prd.md)                    | Problema, proposta de valor, personas, escopo MVP, métricas                   |
| [02 — Arquitetura](02-architecture.md)                      | Monorepo, apps, stack, hospedagem, decisões (ADRs resumidas)                  |
| [03 — Prompt-Mestre](03-master-prompt.md)                   | Prompt original do projeto (histórico — não atualizar)                        |
| [04 — Modelo de Dados](04-data-model.md)                    | Entidades, relações e regras (schema em `apps/api/prisma/`)                   |
| [05 — Billing / Stripe](05-stripe-billing.md)               | Fluxo de assinatura, webhooks, provisionamento, idempotência                  |
| [06 — Multi-tenancy & Domínios](06-multitenancy-domains.md) | Resolução de tenant, subdomínio, domínio próprio, isolamento                  |
| [07 — Roadmap](07-roadmap.md)                               | Fases, milestones, critérios de "pronto"                                      |
| [08 — TODOs](08-todos.md)                                   | Backlog acionável por épico                                                   |
| [09 — Compliance & LGPD](09-compliance-lgpd.md)             | Papéis (controlador/operador), bases legais, DPA, direitos, retenção          |
| [10 — Segurança](10-security.md)                            | AuthN/Z, RBAC, segredos, hardening, checklist OWASP                           |
| [11 — Módulo de Marketing/SEO](11-marketing-seo-module.md)  | SEO dinâmico, tracking, consentimento, captação de leads                      |
| [12 — Deploy & Runbook](12-deploy-runbook.md)               | Deploy em produção, integrações reais (Stripe/R2/Resend/domínios), operação |

## Stack (resumo)

- **Monorepo:** pnpm + Turborepo
- **API:** NestJS + Prisma + PostgreSQL (**Supabase**), hospedada no **Railway** (imagem Docker)
- **Site público:** Next.js (App Router) — Vercel
- **Admin:** Next.js (App Router) — Vercel
- **Pagamentos:** Stripe (Pricing Table + Checkout + Webhooks)
- **Domínios custom:** cadastrados no projeto do site na Vercel (ADR-030)
- **Storage de assets:** Cloudflare R2 / Supabase Storage / UploadThing
- **Auth:** sessão em cookie (**iron-session**), secure-by-default — ver [10](10-security.md)

## Status

Não é mantido aqui (evita cópia que envelhece). Veja **[07 — Roadmap](07-roadmap.md)** para o estado de cada fase e **[08 — TODOs](08-todos.md)** para cada item.
