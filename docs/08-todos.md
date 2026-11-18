# 08 — TODOs (backlog acionável)

Marque `[x]` ao concluir. Organizado por épico. Prioridade: 🔴 alta · 🟡 média · 🟢 baixa.

> **Status atualizado 2026-11-16.** MVP code-complete (API + admin + site + testes/CI). Pendências concentradas em validação com serviços reais (Stripe, R2, domínios na Vercel), execução do go-live (DNS, deploy) e itens jurídicos de LGPD. Itens parciais marcam `[~]` com nota.

## Épico A — Fundação / DevEx

- [x] 🔴 Inicializar monorepo (pnpm-workspace.yaml, turbo.json, tsconfig.base).
- [x] 🔴 Criar apps/api (NestJS), apps/admin e apps/site (Next.js App Router). — os três apps existem; `apps/site` criado em 2026-06-25 (Épico D).
- [~] 🔴 ~~Criar packages: db, types (Zod), ui, sdk, config.~~ — **decisão alterada:** API self-contained (Prisma + contratos dentro de `apps/api`; DTOs em class-validator desde o [ADR-022](02-architecture.md)); pasta `packages/` removida do workspace (2026-11-16), volta se surgir `sdk`/`ui`. Ver [02](02-architecture.md).
- [x] 🔴 docker-compose com Postgres; Prisma init + primeira migração. — migrations em `apps/api/prisma/migrations/` (init 2026-06-26 + `action_tokens` 2026-07-08).
- [x] 🔴 `.env.example` por app; carregamento de config validado (Zod). — validação fail-fast no boot em `src/config/env.validation.ts` (2026-07-08): prod exige `DATABASE_URL` + `SESSION_SECRET`; integrações mock-first são opcionais.
- [~] 🟡 ESLint/Prettier/commitlint/husky compartilhados. — só Prettier; lint = `tsc --noEmit`; faltam ESLint/commitlint/husky.
- [x] 🟡 CI (lint + typecheck + test) no GitHub Actions. — `.github/workflows/ci.yml`: typecheck + unit + e2e (Postgres service) + build dos 3 apps (2026-07-09).
- [x] 🟡 Deploy de produção por app. — workflows manuais `deploy-api`/`deploy-admin`/`deploy-site` (Railway CLI + Vercel CLI), só do `main`; push não publica nada ([ADR-029](02-architecture.md), 2026-11-14). Secrets/variables configurados e primeiro deploy da API via Actions OK (2026-11-17); `railway.json` removido (Config as Code descontinuado no Railway) — configuração do serviço no painel (runbook §3).
- [x] 🟢 Healthcheck e logging estruturado (pino). — health com ping no DB; `nestjs-pino` (JSON em prod, pretty em dev, request id, cookies redigidos) — 2026-07-09.

## Épico B — Auth, Tenancy & RBAC

- [x] 🔴 Modelos User/Membership/Tenant no Prisma.
- [x] 🔴 Cadastro/login + hash **argon2id**. — **Nota:** auth por **sessão em cookie (iron-session)**, não JWT (mudança vs. plano). Guard global secure-by-default + `@Public()`.
- [x] 🔴 Guard de tenant (injeta tenantId; recusa query sem escopo).
- [x] 🔴 RBAC: decorator/guard de roles e permissões por rota.
- [x] 🔴 Teste e2e de isolamento entre tenants. — `test/tenant-isolation.e2e-spec.ts`: 8 cenários (leitura/edição cruzada 404, header forjado 403, sem sessão 401, /platform 403); roda no CI com Postgres real (2026-07-09).
- [x] 🟡 Convite de usuários para o tenant (e-mail + token). — `ActionToken` (uso único, 7 dias) + e-mail de convite; usuário existente recebe aviso de acesso; aceite via `POST /auth/accept-invite` (2026-07-08).
- [x] 🟡 Troca de tenant no admin (multi-membership). — picker pós-login (`GET /auth/memberships` + `POST /auth/select-tenant` → `activeTenantId` na sessão).
- [x] 🟢 Recuperação de senha. — `POST /auth/forgot-password` (resposta neutra, anti-enumeration) + `POST /auth/reset-password` via `ActionToken` de 1h (2026-07-08).

## Épico C — Imóveis, Anúncios & Mídia

- [x] 🔴 CRUD Property + validação Zod.
- [x] 🔴 Gestão de imóveis no admin (CRUD + filtros + paginação). — `/dashboard/properties` (lista/novo/editar/remover, filtros tipo/finalidade/status/cidade), 2026-06-27. Upload de mídia: item abaixo.
- [x] 🔴 Upload de imagens (R2) + PropertyMedia + ordenação. — `StorageService` (S3-compatível, presigned URL) com fallback mock automático sem credenciais; endpoints `/properties/:id/media` (upload-url, registrar, reordenar, remover) + galeria no admin (capa/reordenar/remover) + seed de placeholder, 2026-06-27. ⬜ validar com bucket R2 real + CORS.
- [x] 🔴 Listing vinculado ao corretor (agentId) com permissões.
- [x] 🟡 Filtros/busca (tipo, finalidade, preço, quartos, cidade). — `PropertyFiltersSchema`.
- [x] 🟡 Status do imóvel (ativo/vendido/reservado). — `PropertyStatus` (ACTIVE/INACTIVE/SOLD/RENTED).
- [ ] 🟢 Importação em massa (CSV) — pós-MVP.

## Épico D — Site público

> `apps/site` iniciado (2026-06-25). Endpoints públicos: `GET /api/v1/public/site`, `/public/properties`, `/public/properties/:id` (resolvem tenant por hostname/slug). `tenants/public-config` continua disponível.

- [x] 🔴 Resolução de tenant por hostname. — `getSiteHost()` (Host header; dev via `SITE_DEV_TENANT`). [~] cache/edge ainda não.
- [x] 🔴 Vitrine, listagem e página de detalhe. — home (hero+grid) + **`/imoveis` com filtros/busca/paginação** (form GET, SSR) + `/imoveis/[id]` (2026-07-08). **Redesenhada em 2026-09-10:** busca no hero (abas de finalidade em CSS puro), cards com hierarquia de preço, painel de filtros com chips do que está aplicado, galeria em mosaico, grid de características e footer em colunas. **Template `classic` refeito em 2026-11-17 com cara de imobiliária** ([ADR-031](02-architecture.md), design system em `apps/site/src/templates/classic/DESIGN.md`): saíram faixa de cidades, índices "01 —", lista tipográfica de tipos e todo texto fixo de marketing; busca no topo pensada para o celular (cidade **ou** bairro — a API passou a casar os dois), cards com preço, bairro/cidade, quartos/banheiros/área e WhatsApp visíveis sem hover, WhatsApp no header (inclusive no mobile), rodapé com CRECI/endereço/horário/redes, detalhe com barra de contato fixa no celular (o corpo de `/imoveis/[id]` entrou no contrato do template). Textos e contatos novos editáveis no admin por seção, com limite e dica, e prévia ao vivo no novo visual. Revisado em desktop e 390px com um tenant preenchido e um sem textos. Vagas de garagem ficam para quando o cadastro de imóvel tiver o campo (item logo abaixo).
- [ ] 🟢 Vagas de garagem no cadastro de imóvel. — o card e o detalhe do `classic` já reservam o lugar em `specsOf()` (`templates/classic/parts.tsx`); falta o campo no schema, DTO e formulário do admin.
- [x] 🔴 Branding via CSS variables (cores, radius, fonte, logo, banners). — **reescrito como camada de tokens derivados (2026-09-10, [ADR-020](02-architecture.md)):** `lib/color.ts` + `lib/branding.ts` calculam contraste WCAG para cada par fundo/texto e expõem os tokens ao Tailwind; os 73 hardcodes de cor da vitrine foram eliminados.
- [x] 🟡 Revalidação ISR ao salvar branding/imóvel. — fetches públicos com `revalidate: 60` + webhook `POST /api/revalidate` (secret) disparado pela API (`RevalidateService`) em branding/imóvel/mídia/marketing (2026-07-08).
- [x] 🟡 Página 404/indisponível para hostname desconhecido/suspenso. — fallback "site indisponível" no layout + `not-found`/`error`/`loading` dedicados.
- [x] 🟢 Compartilhamento social (OG) por imóvel. — `generateMetadata` por imóvel (title/description/OG da capa) + **JSON-LD RealEstateListing** (2026-07-08).

## Épico E — Billing (Stripe)

- [x] 🔴 Modelos Subscription, OnboardingToken, WebhookEvent.
- [x] 🔴 Endpoint webhook com raw body + verificação de assinatura.
- [x] 🔴 Idempotência por event.id (`WebhookEvent`).
- [x] 🔴 Handler checkout.session.completed → cria Tenant+Subscription + token + e-mail.
- [x] 🔴 Handlers subscription.created/updated/deleted, invoice.paid/payment_failed.
- [x] 🔴 Fluxo de onboarding (validar token, criar ADMIN, definir slug/branding) + endpoint dev `mock-checkout` (sem Stripe).
- [x] 🟡 Stripe Customer Portal (gestão da assinatura). — `POST /api/v1/billing/portal`.
- [x] 🟡 Mapeamento priceId → limites do plano. — `PlanLimitsService` (env `PLAN_LIMITS` JSON + defaults) com enforcement na criação de imóvel e convite de membro (403); quotas expostas em `GET /billing/subscription` e exibidas em `/dashboard/billing` (2026-07-08).
- [x] 🟡 Estados de acesso por status (grace period). — `Tenant.pastDueSince` + `BILLING_GRACE_DAYS` (padrão 7); regra única em `common/billing-access.ts`: na carência site no ar e admin com aviso; vencida → site fora e admin só na assinatura (402 `BILLING_LOCKED` fora de rotas `@BillingExempt`); CANCELED/SUSPENDED seguem 403. [ADR-024](02-architecture.md) (2026-09-27).
- [ ] 🟢 Pricing Table embutida na landing. — depende da landing.

## Épico F — Branding

- [x] 🔴 Modelo Branding + endpoints. — **schema expandido (2026-06-25):** tema (light/dark/auto), paleta completa (primary/secondary/accent/background/text/button/header/footer), tipografia (corpo + títulos via Google Fonts), `radius` (none→full), `headerStyle`, logos (claro/escuro), favicon, ogImage, banners e `socialLinks`. Sem CSS/script cru (anti-XSS).
- [x] 🔴 Tela de personalização no admin (cores, radius, fonte, logo, banners). — **`/dashboard/branding`** (2026-06-26): tema/forma, paleta completa, tipografia, logos/favicon/OG, banners (`useFieldArray`) e redes sociais. RHF + yup; save gated por `branding.edit` (UX) — API é o gate real (ADMIN/MARKETING).
- [x] 🟡 Preview ao vivo no admin. — `BrandingPreview` espelha a vitrine (header/hero/card/footer) a partir de `form.watch()`. — **(2026-11-16)** passa pelas mesmas correções de contraste da vitrine (`lib/theme-preview.ts` + cópia de `lib/color.ts`) e avisa quando texto/fundo ou texto do botão/botão não chegam a 4,5:1 e o site vai trocar a cor. **(2026-11-17)** segue o novo `classic` (busca, seção de imóveis, contato, rodapé) e mostra os textos e contatos do tenant com a mesma regra de "vazio = oculto".
- [x] 🟡 `themeMode` (light/dark/auto) aplicado no site. — modelado e editável desde sempre, mas **ignorado pela vitrine até 2026-09-10**; agora `auto` emite bloco `prefers-color-scheme` e os neutros escurecem preservando matiz. `logoDarkUrl` e `headerStyle: minimal` também estavam modelados e sem efeito — corrigidos no mesmo passo.
- [x] 🟡 Arquitetura de templates da vitrine (2026-09-10, [ADR-021](02-architecture.md)). — `src/templates/<nome>/` + `registry.ts`, campo `Branding.template` (migration `20260910000000_branding_template`), `TemplateSchema` no contrato e seletor no admin. Adicionar um template é criar a pasta e registrá-la.
- [x] 🟡 Textos e contatos do site editáveis pelo tenant (2026-11-17, [ADR-031](02-architecture.md)). — `Branding.content` (hero, seção de imóveis, bloco de contato, "sobre" do rodapé) e `Branding.contactInfo` (CRECI, telefone, e-mail, endereço, horário), migration `20261117000000_branding_content`; seções agrupadas no admin com limite e dica; vazio = bloco oculto no site.
- [ ] 🟢 Temas pré-prontos (presets). — a camada de tokens do ADR-020 é a base natural: um preset é só um conjunto de valores de `Branding`.
- [ ] 🟡 Segundo template da vitrine. — a costura já existe (ADR-021); falta desenhar o layout alternativo.

## Épico G — Marketing, SEO & Leads

- [x] 🔴 MarketingConfig + PageSeo (CRUD no admin). — modelos + endpoints na API ✅; UI em `/dashboard/marketing` (tracking + SEO por página) ✅ 2026-07-08.
- [x] 🔴 Meta tags dinâmicas por página (generateMetadata no site). — home/listagem/imóvel com `buildMetadata` + override por `PageSeo` do tenant (2026-07-08).
- [x] 🔴 Injeção condicional de GA4/GTM/Meta Pixel (após consentimento). — `ConsentManager` no site: banner LGPD + tags só após aceite, GTM-first; `customHead` só com consentimento total (2026-07-08).
- [x] 🔴 sitemap.xml e robots.txt dinâmicos por tenant. — `app/sitemap.ts` + `app/robots.ts` por hostname, consumindo `GET /public/sitemap` (2026-07-08).
- [x] 🔴 Formulário de captação → Lead (com UTM + consentimento). — endpoint público de captação ✅ + `LeadForm` no site (UTM, consentimento, honeypot).
- [x] 🔴 Anti-spam na captação pública (lado API). — validação de tenant ativo, honeypot (`website`), throttle dedicado (5/min, 30/h), `propertyId` validado contra o tenant e teto de notificações por lead (2026-07-08). Honeypot também nos forms do site (lead e LGPD) ✅; ⬜ Turnstile opcional.
- [x] 🔴 Notificação de lead por e-mail + listagem/gestão no admin. — notificação ✅; `/dashboard/leads` (lista com filtros/busca/paginação + detalhe com pipeline, WhatsApp e UTM) ✅ 2026-07-08.
- [x] 🟡 Status/pipeline de leads. — `LeadStatus` (NEW→CONTACTED→QUALIFIED→CONVERTED/LOST) + endpoint de atualização.
- [x] 🟡 Métricas de marketing no admin. — `GET /metrics/overview` (funil, origem, top imóveis, últimos leads) + dashboard com cards e barras (2026-07-08).
- [ ] 🟢 Webhook de saída de leads (integração externa).

## Épico H — Domínios

- [ ] 🔴 Wildcard DNS p/ subdomínios. — procedimento corrigido no [runbook §4/§5](12-deploy-runbook.md) (DNS na Vercel, ou `_acme-challenge` delegado se ficar em outro provedor); falta executar no go-live.
- [x] 🟡 Modelo Domain + UI de adicionar domínio próprio. — modelo + endpoints ✅; UI em `/dashboard/domains` (add/verify/remove) ✅ 2026-07-08; as instruções passaram a ser os registros DNS de cada domínio (ADR-030).
- [x] 🟡 Integração de domínios próprios + verificação DNS. — `VercelDomainsService` env-gated (`VERCEL_API_TOKEN`/`VERCEL_SITE_PROJECT_ID`): add cadastra no projeto do site, verify checa posse + DNS (ACTIVE com certificado emitível), remove tira do projeto; o painel mostra os registros DNS de cada domínio; sem envs = modo mock. Substituiu a Cloudflare for SaaS (ADR-030, 2026-11-15). ⬜ validar com domínio real.
- [x] 🟡 Canonical/primary + redirects. — `tenant.canonicalHost` nas respostas públicas + `GET /public/canonical-host`; `PATCH /domains/:id/primary` (só ACTIVE) + botão "Tornar principal" no admin; site com `metadataBase`/`rel=canonical`, sitemap/robots/JSON-LD no host canônico e 301 no `middleware.ts` (fail-open, só GET/HEAD). Subdomínio da plataforma protegido (não removível; hostnames sob `PLATFORM_DOMAIN` recusados no cadastro). [ADR-023](02-architecture.md) (2026-09-27).

## Épico I — LGPD & Compliance

- [x] 🔴 Banner de consentimento de cookies (categorias). — `ConsentManager` no site (necessários/analytics/marketing; persistido em localStorage) — 2026-07-08.
- [x] 🔴 Modelo ConsentRecord + registro de consentimento de leads. — `ConsentRecord` modelado + consentimento gravado na captação de lead + banner no site.
- [~] 🔴 Política de Privacidade + Termos de Uso + DPA (operador/controlador). — **rascunhos não-jurídicos** em [`docs/legal/`](legal/) (2026-07-09); falta revisão de advogado(a) + publicação nos sites.
- [x] 🟡 Endpoints de direitos do titular (acesso, correção, eliminação). — página `/privacidade` no site (link no rodapé) + confirmação por e-mail; painel `/dashboard/privacy` (ADMIN) com exportação JSON, correção de lead, anonimização e recusa motivada; prazo de 15 dias. [ADR-025](02-architecture.md) (2026-09-29).
- [x] 🟡 Retenção/expurgo configurável + soft delete. — rotina diária (03h, `@nestjs/schedule`): anonimiza lead sem interação há `leadRetentionMonths` (por tenant, 6–120; padrão `LEAD_RETENTION_MONTHS`=24), pseudonimiza consentimentos órfãos, expurga lead removido há 30 dias e pedido LGPD não confirmado há 7. Configurável em Configurações. [ADR-026](02-architecture.md) (2026-09-29).
- [x] 🟡 Tenant `PENDING` sem e-mail do cliente no nome. — webhook e `mock-checkout` criam o tenant com o placeholder `PENDING_TENANT_NAME` (`onboarding.service.ts`) em vez do e-mail; `Tenant.name` fica fora da anonimização e da retenção, e um onboarding abandonado deixaria o e-mail retido sem prazo (2026-11-17).
- [~] 🟡 Processo de notificação de incidente (prazo ANPD). — processo em [10 §9](10-security.md) (Res. CD/ANPD 15/2024: 3 dias úteis, critérios de risco relevante, registro de 5 anos, papel de operador × controlador) (2026-09-29). Falta: simulado e o documento de registro de incidentes.
- [ ] 🟢 Nomear encarregado (DPO) + canal de contato.

## Épico J — Segurança & Operação

- [x] 🔴 Rate limiting + Helmet + CORS restrito. — Throttler (contadores em memória, instância única — ADR-028) + Helmet + CORS por `CORS_ORIGINS`.
- [x] 🔴 Gestão de segredos por ambiente. — via `configuration.ts` + `.env`, com validação Zod fail-fast no boot (`env.validation.ts`).
- [x] 🟡 AuditLog de ações sensíveis. — login, troca de senha, convites, mudanças de role/remoção.
- [~] 🟡 Backups automáticos do Postgres + teste de restore. — procedimento e checklist no [12 — Deploy & Runbook](12-deploy-runbook.md); provedor = Supabase (backup diário; PITR nos planos pagos); falta o teste de restore em staging.
- [x] 🟡 Monitoramento de erros (Sentry) + uptime. — `SENTRY_DSN` env-gated (report de 500+ no filter); uptime via `GET /health` (runbook §7) — 2026-07-09.
- [x] 🟡 Contratos em `class-validator` + tipos do site gerados do OpenAPI (2026-09-10, [ADR-022](02-architecture.md)). — o Swagger publicava 49 rotas com **zero** schemas (Zod some na metadata de runtime); agora são 42 schemas, com DTOs de resposta que antes não existiam em contrato nenhum. `pnpm generate:api` gera `apps/site/src/lib/api-schema.ts`; `pnpm generate:api:check` roda no CI e falha se o arquivo commitado divergir. 28 casos de regressão em `contracts.spec.ts` fixam as regras traduzidas.
- [x] 🔴 Sanitização do branding que vira CSS (2026-09-10). — `fontFamily`/`headingFontFamily` eram `z.string()` livre no contrato e passaram a ter allowlist (`FontFamily`); o site revalida ao montar os tokens (ADR-020). Sem isso, um ADMIN do tenant conseguiria injetar CSS arbitrário na própria vitrine ao fechar a declaração.
- [x] 🔴 Rate limit e ConsentRecord pelo IP real do visitante (achado em 2026-09-29: o limite de lead por IP virava teto global da plataforma, porque o site chama a API pelo servidor). `TRUST_PROXY_HOPS` + `SITE_API_SECRET`. [ADR-027](02-architecture.md).
- [ ] 🟢 Pentest/scan de dependências (Dependabot/Snyk).

## Épico K — Super-admin (você)

- [x] 🟡 Painel de tenants, assinaturas e métricas (MRR, churn). — `User.isPlatformAdmin` + `PlatformAdminGuard` + `GET /platform/tenants|metrics` (MRR estimado via `monthlyAmount` do `PLAN_LIMITS`); UI em `/platform` no admin (2026-07-08). Churn detalhado fica p/ evolução.
- [ ] 🟢 Impersonação para suporte (com auditoria).
