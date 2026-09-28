# 03 — Prompt-Mestre (reutilizável)

> ⚠️ **DOCUMENTO HISTÓRICO — não descreve o código atual.** Este prompt reflete o **plano
> original** e diverge do que foi implementado em pontos já decididos em ADRs:
> **auth é sessão iron-session (não JWT)** — ADR-008; **API self-contained, sem
> `packages/db|types|config`** — ADR-007; **RBAC tem 4 cargos** (ADMIN/MODERADOR/EDITOR/
> MARKETING, sem OWNER/AGENT) — ADR-010. Foi mantido de propósito como referência de
> escopo/estilo para gerar sistemas semelhantes. Para o estado real, use `CLAUDE.md` e
> os docs [02](02-architecture.md) e [07](07-roadmap.md).

Este é o prompt "ideal", reescrito a partir da sua ideia original — limpo, sem ambiguidades e com as decisões da época incorporadas. Use-o como contexto inicial ao pedir geração/evolução de um sistema semelhante. Há um prompt-mestre completo e depois prompts modulares por fase.

---

## A. Prompt-Mestre completo

```
Você é um(a) engenheiro(a) full-stack sênior. Vamos construir o "ImobiMaster", um
SaaS multi-tenant para imobiliárias, focado em anúncio de imóveis, captação de
leads e marketing. NÃO gere todo o código de uma vez: trabalhe por fases, peça
confirmação ao final de cada fase e mantenha tudo tipado e testável.

## Produto
- Cada imobiliária é um TENANT. Uma assinatura = um tenant (1:1).
- Um tenant tem múltiplos usuários e múltiplos administradores, com RBAC.
- Cada tenant tem um SITE PÚBLICO próprio (vitrine de imóveis) com a sua marca,
  e um PAINEL ADMIN para gerenciar imóveis, equipe, marca e marketing.
- Monetização: assinaturas via Stripe. Uma landing page (fase futura) exibe a
  Pricing Table da Stripe; o checkout acontece na Stripe. O provisionamento do
  tenant ocorre SOMENTE via webhook da Stripe.

## Arquitetura (obrigatória)
- Monorepo com pnpm + Turborepo. Raiz = pasta "imobimaster".
  apps/api (NestJS + Prisma + PostgreSQL)
  apps/admin (Next.js App Router — painel do tenant)
  apps/site (Next.js App Router — vitrine pública, multi-tenant por hostname)
  packages/db (Prisma schema/migrations/seed)
  packages/types (schemas Zod + tipos compartilhados)
  packages/ui (design system) · packages/sdk (client tipado da API) · packages/config
- Hospedagem-alvo: site e admin na Vercel; API NestJS no Railway/Render;
  Postgres no Neon/Supabase; domínios custom via Cloudflare for SaaS;
  storage em R2/Supabase; e-mail via Resend.
- ORM: Prisma. Banco fica no pacote packages/db, consumido pela API.

## Multi-tenancy
- Modelo: User (global) — Membership (vínculo User↔Tenant COM role) — Tenant.
- Roles: OWNER, ADMIN, AGENT (corretor), EDITOR, MARKETING. Permissões via RBAC.
  - OWNER: tudo, incl. billing e exclusão do tenant.
  - ADMIN: tudo exceto billing/exclusão (configurável).
  - AGENT: CRUD dos próprios imóveis/anúncios.
  - EDITOR: edita imagens/infos de imóveis existentes.
  - MARKETING: módulo de marketing e leads.
- Imóvel pertence ao Tenant. Anúncio/listing pertence ao User (corretor) dentro do Tenant.
- Isolamento por tenantId em TODA query (guard/middleware). Nunca vazar dados entre tenants.

## Resolução de tenant e domínios
- apps/site resolve o tenant pelo HOSTNAME via middleware:
  - subdomínio: {slug}.imobimaster.com.br
  - domínio próprio do cliente (ex.: centralimoveis.com.br) via CNAME + Cloudflare
    for SaaS (custom hostnames, SSL automático, sem custo por domínio).
- Tabela Domain (tenantId, hostname, status, isPrimary).

## Branding (customização da marca — simples, NÃO é page builder)
- Config por tenant: corPrimaria, corSecundaria, corBotao, radius (sm/md/lg),
  fonte, logo, favicon, banners (lista), tema claro/escuro.
- Armazenado no banco e servido pela API. O site aplica via CSS variables.
- Toda administração é feita no admin; o site reflete em tempo de request (ISR + revalidação ao salvar).

## Módulo de Marketing/SEO (dinâmico, administrável)
- Por tenant e por página: title, description, OG image, canonical, robots.
- IDs de tracking: GA4, GTM, Meta Pixel; scripts custom (com consentimento LGPD).
- Sitemap.xml e robots.txt dinâmicos por tenant.
- Captação de leads: formulários → entidade Lead (nome, contato, imóvel de
  interesse, origem/UTM, consentimento) → notificação por e-mail + listagem no admin.

## Billing (Stripe)
- Webhook verifica assinatura e é IDEMPOTENTE (persistir event.id).
- Eventos: checkout.session.completed, customer.subscription.created/updated/deleted,
  invoice.paid, invoice.payment_failed.
- No checkout.session.completed: criar/atualizar Tenant + Subscription, gerar um
  TOKEN de convite de uso único (NÃO usar o subscription_id na URL) e enviar e-mail
  com link de onboarding: /onboarding?token=XYZ (expira em 72h).
- Onboarding cria o OWNER, define slug/subdomínio e branding inicial.
- Sincronizar status da assinatura (active, past_due, canceled) e bloquear acesso
  conforme estado.

## Qualidade e segurança
- Validação com Zod em todas as bordas. Auth com JWT (access+refresh) ou Auth.js.
- Hash de senha com argon2/bcrypt. Rate limiting. CORS restrito. Helmet.
- Logs estruturados + auditoria de ações sensíveis.
- Conformidade LGPD: consentimento de cookies, registro de consentimento de leads,
  endpoints para direitos do titular (acesso/eliminação), retenção configurável.
- Testes: unit nos services, e2e nos fluxos críticos (auth, billing webhook, isolamento de tenant).

## Como trabalhar
- Comece pela FASE 0 (scaffolding do monorepo + packages/db + healthcheck).
- A cada fase: liste arquivos a criar, gere o código, explique decisões e PARE para
  revisão. Não avance sem confirmação.
- Sempre escreva código no mesmo estilo/idioma do código existente.
```

---

## B. Prompts modulares (por fase)

Use depois do prompt-mestre, um por vez:

- **Fase 0 — Scaffolding:** "Crie o monorepo (pnpm+turbo), os apps vazios e o packages/db com Prisma conectando a um Postgres local via docker-compose. Adicione healthcheck na API e CI básico. Pare para revisão."
- **Fase 1 — Auth & Tenancy:** "Implemente User/Membership/Tenant, RBAC, JWT e o guard de isolamento por tenantId. Inclua testes de isolamento."
- **Fase 2 — Imóveis & Site:** "CRUD de imóveis/anúncios na API + admin, e a vitrine pública no site com resolução de tenant por hostname e branding via CSS variables."
- **Fase 3 — Billing:** "Integração Stripe: webhook idempotente, provisionamento de tenant, token de onboarding, sincronização de status."
- **Fase 4 — Marketing/Leads:** "Módulo de SEO dinâmico, tracking com consentimento, sitemap/robots e captação de leads."
- **Fase 5 — Domínios custom:** "Integração com Cloudflare for SaaS para custom hostnames + fluxo de verificação de DNS no admin."
- **Fase 6 — LGPD & Hardening:** "Banner de consentimento, endpoints de direitos do titular, retenção, auditoria e checklist de segurança."

---

## C. O que mudou em relação ao seu prompt original

1. Removida a ambiguidade da linguagem da API → **NestJS** definido.
2. **Token de onboarding** seguro substitui o `subscription_id` na URL.
3. **Provisionamento só via webhook** (explicitado) + idempotência.
4. **Hospedagem realista** (API fora da Vercel).
5. **RBAC com papéis nomeados** em vez de "permissões genéricas".
6. **Domínio próprio** via Cloudflare for SaaS (sem custo por domínio).
7. **LGPD** incorporada desde o início, não como um adendo.
8. Estrutura de monorepo com **packages** compartilhados (types/ui/sdk/db/config).
