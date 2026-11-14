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

> **Estrutura real (API self-contained, ADR-007):** Prisma (schema/migrations/seed) e os contratos (DTOs `class-validator`) vivem **dentro** de `apps/api`. **Não** existem `packages/db`, `packages/types` nem `packages/config`; `packages/` está reservado para um futuro `sdk` (client HTTP tipado) e `ui`.

```
imobimaster/
├─ package.json            # raiz, workspaces + scripts turbo
├─ pnpm-workspace.yaml
├─ turbo.json
├─ tsconfig.base.json
├─ .env.example
├─ .github/workflows/       # CI (typecheck + testes + build)
├─ apps/
│  ├─ api/                 # NestJS + Prisma (todo o backend: schema, contratos, módulos)
│  ├─ admin/               # Next.js — painel do tenant (host único admin.<dominio>)
│  └─ site/                # Next.js — vitrine pública (multi-tenant por hostname)
├─ packages/               # (reservado: futuro sdk/ui)
└─ docs/
```

> Enquanto não existe `packages/sdk`, cada frontend mantém seus próprios tipos espelhando os contratos da API (`apps/api/src/contracts/index.ts`) — ao mudar um contrato, atualize os tipos de `admin` e `site` no mesmo passo.

## 3. Apps

### apps/api (NestJS)

- Módulos: `auth`, `tenants`, `users`, `memberships`, `properties`, `listings`, `media`, `branding`, `marketing`, `leads`, `billing` (Stripe), `webhooks`, `domains`.
- Prisma como ORM. Guard global de tenant + RBAC. Validação com **`class-validator` + `class-transformer`** (DTOs decorados, ADR-022); Zod só na validação de env.
- Documentação OpenAPI (Swagger) automática.

### apps/admin (Next.js) — host única `admin.imobimaster.com.br`

- **Iniciado (2026-06-25).** Next 14 App Router + **shadcn/ui** + **react-hook-form** + **yup** + **react-imask** + **TanStack Query** + client `fetch` tipado (`credentials:'include'`).
- Autenticação por sessão (cookie) + **picker de imobiliária pós-login** (multi-tenant). RBAC no front espelha a matriz do backend — **apenas UX**; a API é o gate real.
- Telas prontas: login, onboarding, seletor de imobiliária, dashboard (layout com nav RBAC) e **editor de branding** (`/dashboard/branding` — cores/tema/tipografia/logos/banners/social, com preview ao vivo). A construir: imóveis, anúncios, equipe/permissões, marketing/SEO, leads, billing (portal Stripe), domínio.

### apps/site (Next.js) — vitrine pública multi-tenant

- **Iniciado (2026-06-25).** Resolve o tenant pelo **Host** (`getSiteHost()` lê os headers; em dev usa `SITE_DEV_TENANT`). SSR dinâmico (host-based); ISR é evolução.
- Consome os endpoints **`/public/*`** (sem auth): `GET /public/site`, `/public/properties`, `/public/properties/:id`.
- Vitrine organizada em **templates plugáveis** ([ADR-021](#5-decisões-de-arquitetura-adrs-resumidas)): `src/templates/<nome>/` + `registry.ts`, com o ativo vindo de `Branding.template`. Primitivos compartilhados em `components/ui/`.
- Aplica o branding por uma **camada de tokens derivados** ([ADR-020](#5-decisões-de-arquitetura-adrs-resumidas)): `lib/color.ts` calcula luminância/contraste WCAG e `lib/branding.ts` emite as CSS variables num `<style>` (incluindo o bloco `prefers-color-scheme` quando `themeMode: auto`); os tokens estão registrados no Tailwind, então os componentes escrevem `bg-surface`/`text-on-footer` em vez de cor literal. Mais `generateMetadata` (title/favicon/OG) e lead via **server action** (server-side → sem CORS, sem expor a API).

## 4. Hospedagem (decisão tomada)

| Componente      | Onde                                  | Motivo                                                                                        |
| --------------- | ------------------------------------- | --------------------------------------------------------------------------------------------- |
| Site            | Vercel                                | SSR/ISR, edge, ótimo p/ SEO                                                                   |
| Admin           | Vercel                                | DX, deploy fácil                                                                              |
| API (NestJS)    | **Railway** (Render como alternativa) | conexão persistente, sem cold start crítico, Prisma estável; build pelo `apps/api/Dockerfile` |
| Postgres        | **Supabase**                          | gerenciado, backups automáticos, pooler (Supavisor) incluso — ver ADR-018                     |
| Domínios custom | Cloudflare for SaaS                   | custom hostnames com SSL automático, free até ~100                                            |
| Storage         | Cloudflare R2                         | barato, S3-compatible                                                                         |
| Email           | Resend                                | transacional (onboarding, leads)                                                              |

Passo a passo de deploy em [12 — Deploy & Runbook](12-deploy-runbook.md).

## 5. Decisões de arquitetura (ADRs resumidas)

- **ADR-001 — NestJS fora da Vercel:** serverless degrada NestJS (cold start, pool). API dedicada em Railway/Render. _Consequência:_ CORS + auth entre domínios; dois ambientes de deploy.
- **ADR-002 — Tenant resolvido por hostname:** `site` lê o `Host` e busca o tenant. _Alternativa rejeitada:_ path-based (`/t/slug`) — pior para SEO/marca.
- **ADR-003 — Provisionamento só por webhook Stripe:** nunca na página de sucesso. _Consequência:_ idempotência obrigatória.
- **ADR-004 — Branding em DB, não em código:** config por tenant servida via API; site aplica via CSS variables. _Consequência:_ cache/revalidação ao salvar branding.
- **ADR-005 — Cloudflare for SaaS p/ domínios:** evita custo por domínio e dá SSL automático. _Alternativa:_ Vercel Domains API (mais cara/limitada em escala).
- **ADR-006 — Isolamento por `tenantId` no app layer no MVP; Postgres RLS na fase 2.**
- **ADR-007 — API self-contained (substitui o split `packages/db|types|config`):** Prisma e contratos moram dentro de `apps/api`; abrir a API = ver todo o backend. _Consequência:_ quando os frontends existirem, os contratos serão compartilhados via `packages/sdk` (HTTP tipado), nunca importando internals do backend. _Motivo:_ simplicidade e coesão no MVP de um backend único.
- **ADR-008 — Auth por sessão em cookie (iron-session), não JWT:** guard global secure-by-default exige sessão em toda rota (exceções via `@Public()`); senhas com argon2id. _Alternativa rejeitada:_ JWT access+refresh (arquivos de strategy chegaram a existir, mas não estão em uso). _Consequência:_ cookie compartilhado entre api/app/landing (`SESSION_COOKIE_DOMAIN`); CORS com `credentials: true`.
- **ADR-009 — Painel admin em host única + seletor de tenant pós-login:** o subdomínio do tenant é o **site público**; o admin fica em `admin.imobimaster.com.br` (login 1x → cookie no domínio raiz → picker das memberships → `activeTenantId` na sessão). _Alternativa rejeitada:_ admin por-subdomínio (`{slug}.../admin`) — exigiria fundir site+admin no mesmo host. _Gate de segurança:_ sempre o `Membership`.
- **ADR-010 — RBAC com 4 cargos:** 3 hierárquicos (ADMIN > MODERADOR > EDITOR) + MARKETING (especialista lateral). Substitui os 5 papéis originais. Matriz em [10](10-security.md).
- **ADR-011 — Domínio configurável (`PLATFORM_DOMAIN`):** o domínio de produção não é hardcoded (codinome do projeto/escopo npm = `@imobimaster`; domínio via env). Usado em CORS e na geração do subdomínio no onboarding.
- **ADR-012 — Limites de plano por env (`PLAN_LIMITS`), não em tabela (2026-07-08):** o mapeamento `priceId → quotas` (imóveis, usuários, `monthlyAmount` p/ MRR) vive num JSON de env com defaults, e o enforcement acontece nos services (criação de imóvel, convite). _Motivo:_ planos mudam raramente e junto com a Pricing Table da Stripe; env evita migração/CRUD para um dado quase estático. _Consequência:_ trocar quota = trocar env + redeploy; se surgir self-service de planos, promover a tabela.
- **ADR-013 — Super-admin como flag de usuário (`User.isPlatformAdmin`) (2026-07-08):** operador da plataforma é um booleano no User + `PlatformAdminGuard` (rotas `/platform/*`), fora do RBAC de tenant. _Motivo:_ papel de plataforma é ortogonal ao membership; misturá-lo na matriz de roles contaminaria o isolamento por tenant. A flag é lida do banco a cada request (revogação imediata).
- **ADR-014 — Tokens de ação em DB (`ActionToken`), não JWT (2026-07-08):** convite de equipe e reset de senha usam o mesmo padrão do `OnboardingToken` (hex 32 bytes, TTL, `usedAt`, invalidação dos anteriores). _Motivo:_ revogação, uso único e auditoria — impossíveis com JWT stateless (doc 05 §6 já firmava isso para onboarding).
- **ADR-015 — ISR híbrida no site: TTL 60s + webhook de revalidação (2026-07-08):** as leituras públicas usam `revalidate: 60`, e mutações relevantes (branding, imóvel, mídia, marketing) disparam `POST /api/revalidate` (segredo compartilhado, fire-and-forget) que faz `revalidatePath('/', 'layout')`. _Motivo:_ edição no admin reflete em segundos sem abrir mão do cache; a falha do webhook degrada para o TTL, nunca derruba a mutação.
- **ADR-016 — Tracking só após consentimento, GTM-first (2026-07-08):** nenhum script de GA4/GTM/Pixel/customHead é injetado antes do aceite no banner (LGPD, doc 09/11); com GTM configurado, só o container é injetado. `customHead` exige consentimento total e é injetado de forma controlada (script/meta/link apenas).
- **ADR-017 — Integrações externas env-gated com modo mock (2026-07-09):** Stripe, R2, Resend, Cloudflare for SaaS e Sentry ativam por env e degradam para mock/no-op sem credenciais. _Motivo:_ dev e CI rodam ponta-a-ponta sem contas externas; produção ativa cada peça de forma independente (ver [12 — Runbook](12-deploy-runbook.md)).
- **ADR-018 — Supabase como Postgres gerenciado, com duas URLs (2026-07-30):** `DATABASE_URL` aponta para o pooler (Supavisor, :6543) e `DIRECT_URL` para a conexão direta (:5432); o schema declara `directUrl` para o Prisma usar a direta apenas em migrations. _Motivo:_ o pooler em modo transaction não suporta advisory locks/DDL do `migrate deploy`, mas é o que o runtime precisa para não estourar conexões. _Consequência:_ `DIRECT_URL` é obrigatória em qualquer ambiente que rode o Prisma CLI (inclusive dev e CI, onde aponta para o mesmo banco).
- **ADR-019 — Dev roda no host; Docker só para infra e produção (2026-07-30):** o compose local sobe apenas o Postgres; os 3 apps rodam via `pnpm dev`. O `apps/api/Dockerfile` é exclusivo de produção. _Motivo:_ a imagem de dev duplicava o ambiente (dois `node_modules`, duas fontes de verdade para portas) e brigava pela 3001 com o fluxo host, sem ganho real — a paridade que importa é a da imagem de produção, exercitada no deploy. _Consequência:_ não há hot-reload em container; para validar a imagem roda-se `docker build -f apps/api/Dockerfile .`.

- **ADR-020 — White-label por tokens derivados, com contraste calculado (2026-09-10):** o `Branding` do tenant não é mais aplicado direto nos componentes; `apps/site/src/lib/branding.ts` converte as cores de marca num conjunto de **tokens semânticos** (`--c-bg`, `--c-surface`, `--c-fg-muted`, `--c-on-header`, `--c-on-footer`…) em que todo par fundo/texto tem o texto escolhido por **luminância relativa WCAG** (`lib/color.ts`), e os tokens são expostos ao Tailwind (`bg-surface`, `text-fg-muted`, `text-on-footer`). _Motivo:_ a aplicação anterior deixava cor fixa nos componentes (73 ocorrências de `bg-white`/`text-black`/`text-white`), então paletas fora do padrão quebravam o site — footer claro apagava o texto branco fixo, e qualquer tema escuro deixava cards brancos. _Consequências:_ (a) nenhum componente da vitrine deve usar cor literal do Tailwind — a exceção legítima é texto claro sobre o scrim escuro de uma foto; (b) `themeMode` (light/dark/auto) passou a valer de fato, com `auto` emitindo um bloco `prefers-color-scheme`; (c) os neutros escurecem preservando matiz (um header bege vira marrom escuro, não cinza), enquanto cores de marca nunca são alteradas; (d) como o CSS agora é gerado num `<style>`, a camada de tokens sanitiza tudo que entra nele (cores revalidadas como hex, nomes de fonte por allowlist).

- **ADR-021 — Vitrine organizada em templates plugáveis (2026-09-10):** os componentes de aparência do `apps/site` saíram de `components/` e passaram a viver em `src/templates/<nome>/`, cada template exportando o contrato `Template` (Header, Footer, Home, PropertyCard, Filters, Gallery, Pagination) e sendo registrado em `templates/registry.ts`. As páginas em `app/` cuidam de dados, SEO e composição; o template cuida do visual. O template ativo vem de `Branding.template` (string com default `classic`), e `getTemplate()` cai no padrão diante de um nome desconhecido. _Motivo:_ o produto vende site próprio por imobiliária, mas existia um único layout fixo — sem uma costura explícita, o segundo template viraria `if` espalhado pelas páginas. _Consequências:_ (a) adicionar um template é criar a pasta e registrá-la, sem tocar nas páginas; (b) o campo é **string, não enum** — templates entram e saem sem migração, e o fallback protege o site de um nome órfão; (c) enquanto não existir `packages/sdk`, o catálogo mostrado no admin (`apps/admin/src/lib/site-templates.ts`) é espelhado à mão a partir do registry; (d) `components/ui/` guarda os primitivos compartilhados entre templates, e `components/lead-form.tsx` e `consent-manager.tsx` seguem fora dos templates por serem comportamento, não aparência.

- **ADR-022 — DTOs em `class-validator` e tipos do site gerados do OpenAPI (2026-09-10):** os contratos da API saíram de schemas **Zod** para **classes decoradas** (`class-validator` + `class-transformer`), e o `apps/site` passou a consumir tipos **gerados** do documento OpenAPI (`pnpm generate:api` → `openapi-typescript` → `apps/site/src/lib/api-schema.ts`). _Motivo:_ o `@nestjs/swagger` gera schema por reflexão de metadata em runtime, e um `type` inferido do Zod some na compilação — o resultado é que o Swagger publicava 49 rotas com **zero** schemas, e os frontends mantinham cópias dos formatos escritas à mão que envelheciam em silêncio (foi assim que `fontFamily` ficou sem validação até 2026-09-10). Com DTOs nativos o mesmo documento passou a ter **42 schemas**, e o site deixou de adivinhar o que a API devolve. _Consequências:_ (a) foram criados **DTOs de resposta** — antes o contrato só descrevia entradas; (b) as classes mantêm os **nomes** dos tipos antigos (`UpdateBrandingInput`, não `...Dto`), para não quebrar os 26 arquivos que já os importavam; (c) os enums são tupla `as const` + union, **não** `enum` do TS, porque os services passam literais direto ao Prisma; (d) o `ValidationPipe` global usa `whitelist` **sem** `forbidNonWhitelisted`, preservando o `.strip()` que o Zod fazia — ligar o forbid passaria a rejeitar com 400 requisições hoje aceitas; (e) DTO em controller precisa ser **import de valor**: com `import type` o TS apaga o símbolo, `design:paramtypes` vira `Object` e a validação é pulada em silêncio; (f) o Zod **permanece** em `config/env.validation.ts` — é validação de bootstrap de processo, não DTO de rota, e não participa do Swagger; (g) o arquivo gerado é commitado e o CI roda `pnpm generate:api:check`, que regenera offline (sem banco nem API no ar) e falha se divergir — sem esse passo o artefato gerado viraria a segunda fonte de verdade que a mudança queria eliminar.

- **ADR-023 — Host canônico por tenant: principal ACTIVE + redirect 301 no middleware do site (2026-09-27):** a API expõe `tenant.canonicalHost` em todas as respostas públicas — o `Domain` com `isPrimary` **e** `status=ACTIVE`, senão `{slug}.{PLATFORM_DOMAIN}` — e um `GET /public/canonical-host` leve. O site usa esse host como `metadataBase` (todo `rel=canonical` é relativo a ele), como base do sitemap/robots/JSON-LD, e o `middleware.ts` responde **301** de qualquer outro hostname do tenant para ele (preservando path e query). O ADMIN troca o principal em `PATCH /domains/:id/primary` (só domínio ACTIVE, troca atômica em transação). _Motivo:_ o doc 06 §6 previa canonical único, mas o site usava o `Host` da requisição — cada hostname se declarava canônico e o Google via conteúdo duplicado entre subdomínio e domínio próprio. _Decisão sobre o "se o cliente quiser" do doc 06:_ **não há flag separada** — escolher um domínio próprio como principal **é** o opt-in do redirect; quem não quer redirect deixa o subdomínio como principal. _Consequências:_ (a) principal que cai de ACTIVE (DNS removido, SSL expirado) sai do canonical automaticamente, sem redirect para um host quebrado; (b) o middleware é **fail-open** (timeout de 1,5s, erro da API ou host desconhecido = segue sem redirect), só redireciona GET/HEAD (POST quebraria server actions) e ignora `/api/*` e `/_next/*`; (c) cache em memória por instância com TTL de 60s, então a troca de principal leva até 1 min para refletir no redirect; (d) filtros/paginação de `/imoveis` canonizam para `/imoveis`; (e) o subdomínio da plataforma é **gerenciado**: não pode ser removido nem "verificado" na Cloudflare, e hostnames sob `PLATFORM_DOMAIN` são recusados no cadastro de domínio — antes, um tenant conseguia reservar o subdomínio de um slug que outro ainda escolheria, e o `upsert` do onboarding manteria a linha com o primeiro.

- **ADR-024 — Carência de billing com regra única (`billingAccess`) (2026-09-27):** o acesso de um tenant por billing é decidido por uma função pura em `apps/api/src/common/billing-access.ts`, a partir de `status`, `Tenant.pastDueSince` e `BILLING_GRACE_DAYS` (padrão 7), devolvendo `full | grace | locked | blocked | pending`. PAST*DUE dentro da carência (`grace`) mantém site e admin funcionando, com aviso no admin; vencida (`locked`), o site sai do ar e o `TenantGuard` responde **402** com `code: BILLING_LOCKED` em toda rota, exceto as marcadas com `@BillingExempt()` (hoje só o controller de billing). \_Motivo:* o doc 05 §8 previa "acesso com aviso" em PAST*DUE, mas o site público exigia `ACTIVE` — um cartão recusado derrubava o site do cliente na hora, e o admin, ao contrário, ficava liberado sem prazo. \_Consequências:* (a) guard, API pública e `/auth/me` chamam a mesma função, então nunca divergem; (b) `pastDueSince` é gravado só na **entrada** em PAST_DUE (retentativas da Stripe não reiniciam a carência) e antes do status, e é limpo em qualquer outra transição; (c) PAST_DUE sem data (registro antigo, webhook fora de ordem) conta a carência a partir de agora — na dúvida, a favor do cliente; a migration faz esse backfill; (d) status desconhecido cai em `blocked` (fecha por padrão); (e) o `locked` ainda passa no `select-tenant` e no billing, senão o inadimplente não teria como pagar; (f) o filtro global de exceções passou a repassar `code` quando presente, para o front reagir sem depender do texto.

- **ADR-025 — Direitos do titular sobre leads: pedido verificado por e-mail, executado pelo controlador (2026-09-29):** o titular de um lead pede acesso, correção, eliminação, portabilidade ou revogação em `/privacidade` no site do tenant; a API grava um `PrivacyRequest` (`PENDING_VERIFICATION`) e manda um link de confirmação ao e-mail informado; confirmado, o pedido vira `OPEN` com prazo de 15 dias e aparece para o **ADMIN** do tenant, que executa pelo painel (exportar JSON, corrigir lead, anonimizar, encerrar ou recusar com motivo). _Motivo:_ pelo doc 09 §1 a imobiliária é **controladora** dos leads e a ImobiMaster só **operadora** — então a plataforma registra, verifica e entrega, mas nunca decide sozinha sobre o dado; e o pedido chega por formulário público, então sem provar a posse do e-mail qualquer pessoa pediria a exclusão dos dados de outra. _Consequências:_ (a) só o **hash** (sha256) do token fica no banco, e ele é de uso único; (b) a confirmação é por **botão** (POST), não ao abrir o link — scanners de e-mail abrem URLs sozinhos; (c) a resposta pública é idêntica exista ou não o e-mail, e há teto de 3 pedidos não confirmados por e-mail+tenant; (d) eliminação **anonimiza** em vez de apagar (Art. 16): o lead segue no funil como "Titular anonimizado", e o `ConsentRecord` troca o e-mail por `anon:<sha256>`, preservando a prova de consentimento sem identificar ninguém; (e) correção só alcança leads cujo e-mail é o do pedido; (f) o `AuditLog` registra ação e ids, nunca o valor do dado pessoal; (g) o host do pedido sai do request do site (server action), nunca de campo do formulário; (h) direitos dos **assinantes** (onde a ImobiMaster é controladora) ficam fora — atendidos manualmente pelo encarregado.

- **ADR-026 — Retenção de leads por inatividade, com anonimização e rotina diária em processo (2026-09-29):** uma rotina `@nestjs/schedule` roda às 03h (America/Sao*Paulo) dentro da API e, por tenant: anonimiza leads sem interação (`updatedAt`) há mais que `Tenant.leadRetentionMonths` (6–120; `null` = `LEAD_RETENTION_MONTHS`, padrão 24); pseudonimiza o `ConsentRecord` só de quem ficou sem nenhum lead identificável; apaga de vez leads removidos no painel há mais de 30 dias; e apaga pedidos LGPD nunca confirmados após 7 dias. \_Motivo:* o doc 09 §6 exigia retenção configurável e expurgo, e só existia o soft delete — o dado ficava para sempre. _Decisões:_ (a) **inatividade**, não idade: um lead antigo em negociação ativa não pode sumir; (b) **anonimizar** (não apagar) pela mesma regra do ADR-025, extraída para `privacy/anonymize.ts` — senão o mesmo titular teria dados "apagados" de dois jeitos; (c) cron **em processo**, sem fila: a rotina é diária e idempotente, e `RETENTION_JOB_ENABLED` permite desligá-la; (d) meses de calendário, não 30 dias fixos; (e) falha num dia é logada e não derruba a API; (f) cada tenant alterado ganha um `AuditLog` `retention.applied` com as contagens. _Fora do escopo:_ dados de assinante, billing e o próprio `AuditLog` (prazos fiscais/contratuais a definir com o jurídico).

- **ADR-027 — Rate limit e prova de consentimento pelo IP do visitante (2026-09-29):** a API passa a (1) confiar em `TRUST_PROXY_HOPS` saltos de proxy (`app.set('trust proxy')`, padrão 1 em produção) e (2) aceitar o IP que o site repassa em `x-client-ip`, **só** quando acompanhado de `x-site-secret` igual a `SITE_API_SECRET`. Um `ClientIpMiddleware` resolve o IP uma vez por request; o `ClientIpThrottlerGuard` (substitui o `ThrottlerGuard` global) conta por ele; as rotas públicas usam `@ClientIp()` em vez de `@Ip()`. O site repassa também o `user-agent` do visitante. _Motivo:_ as rotas públicas (lead, pedido LGPD) são chamadas por server actions, então o remetente era sempre o servidor do site — o limite de 5 leads/min e 30/h por IP virava um **teto da plataforma inteira** (o 31º lead da hora, somando todos os clientes, levava 429), e o `ConsentRecord` gravava IP e user-agent do servidor, sem valor de prova. Sem `trust proxy`, até o login do painel (5/min) era compartilhado por todos os usuários atrás do proxy da Railway. _Consequências:_ (a) sem `SITE_API_SECRET` (dev) o comportamento é o antigo — nada quebra, só não isola; (b) o segredo é comparado em tempo constante e o IP validado com `net.isIP`; (c) `TRUST_PROXY_HOPS` errado para mais permitiria forjar `X-Forwarded-For` — por isso é número de saltos, não `true`.
- **ADR-028 — API em instância única, rate limit em memória (2026-11-14):** o throttler perdeu o storage distribuído e passou a contar só em memória; o compose de dev sobe apenas o Postgres. _Motivo:_ o MVP roda com uma réplica da API no Railway, e a infra pensada para escala horizontal custava dependência, env e serviço sem uso real. _Consequência:_ escalar para 2+ réplicas exige reintroduzir um storage compartilhado para o throttler (senão o limite passa a contar por réplica) — decisão a tomar quando houver carga que justifique.
- **ADR-029 — Deploy manual pelo GitHub Actions (2026-11-14):** nenhum push publica nada sozinho. O serviço da API no Railway não tem repositório conectado e os projetos da Vercel têm `git.deploymentEnabled: false`; cada app tem um workflow `workflow_dispatch` (`deploy-api`, `deploy-admin`, `deploy-site`) que só roda a partir do `main`, publicando via `railway up` e `vercel deploy --prebuilt`. _Motivo:_ controle explícito de quando cada app vai para produção, num só lugar (Actions), com histórico e aprovação opcional pelo environment `production`. _Consequências:_ (a) também não há preview deploy por PR na Vercel; (b) o `turbo-ignore` saiu dos `vercel.json` — quem decide o que publicar é quem dispara; (c) as envs dos apps continuam nos painéis das plataformas, o GitHub guarda só os tokens de deploy.

> Para registrar ADRs formais use a skill `engineering:architecture`.

## 6. Ambientes

- `local` · `staging` · `production`.
- Variáveis em `.env` por app; segredos no provedor (Railway/Vercel). Ver [10](10-security.md).

### Dev local (portas)

| App                                  | Porta    | Onde (padrão) | URL                          |
| ------------------------------------ | -------- | ------------- | ---------------------------- |
| **site** (Next.js — vitrine pública) | **3000** | host          | http://localhost:3000        |
| **api** (NestJS)                     | **3001** | host          | http://localhost:3001/api/v1 |
| **admin** (Next.js — painel)         | **3002** | host          | http://localhost:3002        |

**Fluxo único: tudo no host.** `pnpm infra:up` sobe só o Postgres em container; `pnpm dev` roda os 3 apps no host (hot-reload nativo, debugger direto). Os frontends apontam para a API em `:3001` (`NEXT_PUBLIC_API_URL` / `API_URL`); CORS da API libera `:3002` (admin) e `:3000` (site). O `apps/api/Dockerfile` existe **só para produção** (ADR-019).
