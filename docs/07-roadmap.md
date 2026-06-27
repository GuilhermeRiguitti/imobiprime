# 07 — Roadmap

Fases incrementais. Cada fase tem critério de "pronto" (DoD). Não avançar sem DoD.

> **Legenda de status:** ✅ concluído · 🟡 parcial · ⬜ não iniciado. Atualizado 2026-06-24.
> A maior parte do MVP de **backend** está pronta na `apps/api`; o que falta é, sobretudo, **frontends** (`admin`/`site`), a **primeira migração Prisma** e DoDs que dependem de testes/integração ponta-a-ponta.

## Fase 0 — Fundação (scaffolding) — 🟡 parcial
- ✅ Monorepo pnpm + Turborepo; `apps/api` + `apps/admin` criados. ⬜ `apps/site` ainda não existe.
- 🟡 Decisão alterada: **sem `packages/db|types|config`** — Prisma e contratos Zod vivem dentro da `apps/api` (API self-contained). Ver [02](02-architecture.md).
- ✅ Healthcheck na API; ✅ `.env.example`; 🟡 format (Prettier) ok, lint = `tsc --noEmit` (sem ESLint), ⬜ CI.
- **DoD:** ⬜ parcial — `GET /health` responde, mas os 3 apps ainda não sobem (faltam admin/site) e a migração inicial ainda não foi gerada.

## Fase 1 — Auth, Tenancy & RBAC — 🟡 parcial (backend ✅)
- ✅ User/Membership/Tenant; ✅ login + hash de senha (**argon2id**). **Auth por sessão em cookie (iron-session)**, não JWT (mudança vs. plano original).
- ✅ Guard de isolamento por `tenantId`; ✅ RBAC **(ADMIN/MODERADOR/EDITOR/MARKETING)** — ver matriz em [10](10-security.md).
- ✅ Admin: login + troca de tenant (picker pós-login) em `apps/admin`. ⬜ páginas internas do painel.
- **DoD:** ⬜ falta o teste e2e provando isolamento entre tenants.

## Fase 2 — Imóveis, Anúncios & Site público — 🟡 parcial (backend ✅)
- ✅ CRUD de Property + ✅ Listing (modelos + endpoints); ✅ **upload de mídia (Cloudflare R2)**.
- ✅ **Gestão de imóveis no admin** (`/dashboard/properties`: lista com filtros + paginação, criar/editar/remover, badges de status — 2026-06-27). RHF + yup; ações gated por `property.*` na UX (API é o gate real). ✅ edição de status (ACTIVE/INACTIVE/SOLD/RENTED) via `PATCH /properties/:id` (`status` adicionado ao `UpdatePropertyInputSchema`).
- ✅ **Upload de mídia (R2)** (2026-06-27): `StorageService` (S3-compatível) com presigned URL (PUT direto do browser) e **fallback automático para mock** (placeholders) sem credenciais; endpoints `POST/PATCH/DELETE /properties/:id/media[...]` (upload-url, registrar, reordenar, remover); galeria no admin (capa, reordenar, remover) e seed de placeholder. ⬜ falta validar com bucket R2 real + CORS.
- 🟡 Site: ✅ vitrine + página de detalhe + resolução por hostname (`apps/site`, endpoints `/public/*`); ⬜ filtros/busca e ISR.
- ✅ Branding por tenant servido pela API + **aplicado via CSS variables no site** (cores, fonte Google, radius); ✅ **editor no admin** (`/dashboard/branding` com preview ao vivo, 2026-06-26); ⬜ upload de mídia.
- **DoD:** 🟡 vitrine renderiza com a marca do tenant, o editor de branding existe no admin e o upload de mídia (R2) está implementado; falta filtros/ISR no site e a validação com bucket R2 real.

## Fase 3 — Billing (Stripe) — 🟡 parcial (backend ✅)
- ✅ Webhook idempotente (`WebhookEvent`), provisionamento de tenant; ⬜ Pricing Table na landing.
- ✅ OnboardingToken + e-mail (Resend) + fluxo de onboarding.
- ✅ Customer Portal; sincronização de status (handlers de subscription/invoice).
- **DoD:** ⬜ falta validar ponta-a-ponta com assinatura de teste (criação via webhook + ativação via token + bloqueio no cancelamento).

## Fase 4 — Marketing, SEO & Leads — 🟡 parcial (backend ✅)
- ✅ MarketingConfig/PageSeo (modelos + endpoints); GA4/GTM/Pixel armazenados. ⬜ meta tags dinâmicas e sitemap/robots (dependem do `apps/site`).
- ✅ Captação de Lead (endpoint público + UTM + consentimento) + ✅ notificação por e-mail; ⬜ listagem/gestão no admin (depende de `apps/admin`).
- **DoD:** ⬜ depende dos frontends.

## Fase 5 — Domínios próprios — 🟡 parcial
- 🟡 Modelo `Domain` + endpoints de gestão (add/list/verify) ✅; ⬜ integração real com Cloudflare for SaaS (custom hostnames) + verificação DNS.
- ⬜ Canonical/primary domain; redirects (dependem do `apps/site`).
- **DoD:** ⬜ falta a integração Cloudflare servindo o domínio com SSL.

## Fase 6 — LGPD & Hardening — 🟡 parcial
- 🟡 `ConsentRecord` modelado + consentimento registrado na captação de lead ✅; ⬜ banner de consentimento (frontend) e endpoints de direitos do titular; ⬜ retenção/expurgo.
- ✅ `AuditLog`; ✅ rate limiting (Throttler); ✅ Helmet + CORS restrito; ⬜ revisão OWASP formal; ⬜ backups.
- ⬜ Política de Privacidade + Termos + DPA publicados.
- **DoD:** ⬜ checklist de [09](09-compliance-lgpd.md) e [10](10-security.md) ainda em aberto.

## Fase 7 — Polish & Go-live
- Observabilidade (logs/erros/uptime); dashboards super-admin; documentação de operação.
- Landing definitiva; testes de carga básicos; runbook de incidentes.
- **DoD:** ambiente de produção estável + onboarding < 15 min.

## Pós-MVP (backlog de futuro)
- Integração com portais (Zap/VivaReal), CRM, WhatsApp Business API.
- Relatórios de marketing, A/B testing, templates de site, app mobile.
- Postgres RLS, multi-região, fila de jobs dedicada.
