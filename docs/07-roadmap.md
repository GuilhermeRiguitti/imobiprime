# 07 — Roadmap

Fases incrementais. Cada fase tem critério de "pronto" (DoD). Não avançar sem DoD.

> **Legenda de status:** ✅ concluído · 🟡 parcial · ⬜ não iniciado. Atualizado **2026-11-16**.
> O MVP está **code-complete e testado** (backend + admin + site + testes/CI). O que resta são
> validações com serviços externos reais (Stripe live, bucket R2, domínios na Vercel) e as
> pendências jurídicas de LGPD — ver [12 — Deploy & Runbook](12-deploy-runbook.md).

## Fase 0 — Fundação (scaffolding) — ✅ concluída

- ✅ Monorepo pnpm + Turborepo; `apps/api` + `apps/admin` + `apps/site` criados.
- ✅ Decisão: **sem `packages/db|types|config`** — API self-contained (ADR-007).
- ✅ Healthcheck (com ping no DB); ✅ `.env.example`; ✅ env validada com Zod no boot; ✅ **CI GitHub Actions** (typecheck + testes + build). Lint = `tsc --noEmit` (ESLint fica p/ evolução).
- ✅ Migrations Prisma (init 2026-06-26 + incrementais).
- **DoD:** ✅ os 3 apps sobem, `GET /health` responde com `db: up`, migração aplicada.

## Fase 1 — Auth, Tenancy & RBAC — ✅ concluída

- ✅ User/Membership/Tenant; ✅ login argon2id por **sessão iron-session** (não JWT).
- ✅ Guard de isolamento por `tenantId`; ✅ RBAC (ADMIN/MODERADOR/EDITOR/MARKETING).
- ✅ Admin: login + picker de tenant + páginas internas completas.
- ✅ Convites de equipe (ActionToken + e-mail + accept-invite) e reset de senha por e-mail.
- **DoD:** ✅ e2e `tenant-isolation.e2e-spec.ts` (8 cenários, roda no CI).

## Fase 2 — Imóveis, Anúncios & Site público — ✅ concluída (🟡 validação R2 real)

- ✅ CRUD Property + Listing; ✅ upload de mídia (presigned R2, Content-Length assinado, mock sem credenciais); ✅ gestão no admin (filtros, paginação, galeria).
- ✅ Site: vitrine + `/imoveis` com **filtros/busca/paginação** + detalhe; ✅ **ISR** (60s + webhook `/api/revalidate` disparado pela API).
- ✅ Branding: editor completo no admin (preview ao vivo + **upload de logos/favicon/OG/banners**) aplicado via CSS variables no site.
- **DoD:** ✅ vitrine com a marca do tenant + filtros + ISR. ⬜ resta validar com bucket R2 real + CORS (runbook §6).

## Fase 3 — Billing (Stripe) — ✅ code-complete (🟡 validação com conta real)

- ✅ Webhook idempotente **claim-first** (race-safe) + reuso de token em retry; ✅ provisionamento; ✅ onboarding por token; ✅ Customer Portal; ✅ sincronização de status.
- ✅ **Limites de plano** (`PLAN_LIMITS`: priceId → quotas) com enforcement e exibição no admin.
- ✅ Testes unitários do webhook (assinatura inválida, idempotência, retry) com payloads assinados.
- ✅ **Carência de inadimplência** (2026-09-27, [ADR-024](02-architecture.md)): PAST_DUE mantém site e admin por `BILLING_GRACE_DAYS`; vencida, site sai do ar e admin fica restrito à assinatura (402 `BILLING_LOCKED`).
- ✅ API sobe sem `STRIPE_SECRET_KEY` (cliente Stripe opcional, ADR-017) — antes o boot quebrava sem conta Stripe, derrubando dev e o e2e do CI.
- **DoD:** 🟡 fluxo coberto por teste + mock-checkout; falta rodada ponta-a-ponta com Stripe test real (Stripe CLI — runbook §6). ⬜ Pricing Table na landing (depende da landing, Fase 7).

## Fase 4 — Marketing, SEO & Leads — ✅ concluída

- ✅ MarketingConfig/PageSeo com UI no admin; ✅ meta tags dinâmicas (`generateMetadata` + override por PageSeo); ✅ **JSON-LD RealEstateListing**; ✅ sitemap/robots dinâmicos por tenant.
- ✅ GA4/GTM/Pixel injetados **só após consentimento** (GTM-first); `customHead` só com consentimento total.
- ✅ Captação de lead (UTM + honeypot + consentimento + validação de tenant) + notificação + **gestão no admin** (filtros + pipeline).
- ✅ Métricas no dashboard (funil, origem, top imóveis).
- **DoD:** ✅.

## Fase 5 — Domínios próprios — ✅ code-complete (🟡 validação com domínio real)

- ✅ Modelo `Domain` + UI no admin (add/verify/remove + registros DNS de cada domínio).
- ✅ Domínios próprios cadastrados no projeto do site na **Vercel**, env-gated (add/status/remove + registros DNS por domínio; ACTIVE com posse verificada e DNS apontando) — ADR-030, substituiu a Cloudflare for SaaS em 2026-11-15.
- ✅ Domínio principal canônico + redirect 301 (2026-09-27, [ADR-023](02-architecture.md)): `PATCH /domains/:id/primary`, `rel=canonical`/sitemap/robots no host canônico, 301 no middleware do site. Subdomínio da plataforma protegido contra cadastro por outro tenant.
- ⬜ Wildcard DNS `*.{PLATFORM_DOMAIN}` (infra, go-live).
- **DoD:** 🟡 falta validar com um domínio real servindo a vitrine com SSL na Vercel (runbook §6).

## Fase 6 — LGPD & Hardening — 🟡 parcial

- ✅ `ConsentRecord` + consentimento na captação; ✅ **banner de cookies** com categorias no site.
- ✅ `AuditLog`; ✅ rate limiting; ✅ Helmet + CORS; ✅ env validada; ✅ e-mails com escape de HTML; ✅ logs estruturados com redação de cookies; ✅ Sentry opcional.
- ✅ Direitos do titular sobre leads (ADR-025); ✅ retenção/expurgo automático (ADR-026); ⬜ revisão OWASP formal; 🟡 backups (procedimento no runbook; execução depende do provedor).
- ⬜ Política de Privacidade + Termos + DPA **publicados** (rascunhos não-jurídicos em `docs/legal/`; exige revisão de advogado).
- **DoD:** ⬜ checklists de [09](09-compliance-lgpd.md) e [10](10-security.md) com pendências jurídicas/operacionais.

## Fase 7 — Polish & Go-live — 🟡 em andamento

- ✅ Observabilidade (pino + Sentry env-gated + health com DB); ✅ dashboard super-admin (`/platform`: tenants, assinaturas, MRR estimado); ✅ runbook de deploy/operação ([12](12-deploy-runbook.md)); ✅ infra enxuta — API em instância única sem Redis ([ADR-028](02-architecture.md)) e deploy manual por app pelo GitHub Actions ([ADR-029](02-architecture.md)).
- ⬜ Landing definitiva com Pricing Table; ⬜ testes de carga básicos; ⬜ execução do checklist go-live (runbook §8).
- **DoD:** ambiente de produção estável + onboarding < 15 min.

## Pós-MVP (backlog de futuro)

- Integração com portais (Zap/VivaReal), CRM, WhatsApp Business API.
- Relatórios de marketing avançados, A/B testing, templates de site, app mobile.
- Postgres RLS, multi-região, fila de jobs dedicada, impersonação de suporte (com auditoria), churn no /platform.
