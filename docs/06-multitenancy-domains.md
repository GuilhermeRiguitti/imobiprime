# 06 — Multi-tenancy & Domínios

## 1. Modelo de tenancy

- **Pool model** (banco único, dados separados por `tenantId`). Simples e barato para MVP.
- Isolamento garantido em 3 camadas:
  1. **Sessão (iron-session)** identifica o `userId`; o `tenantId` é resolvido por request (Origin/subdomínio → `Domain`, ou `activeTenantId` da sessão) e a **role** vem do `Membership`.
  2. **Guard/Interceptor** na API injeta `tenantId` e força filtro em toda query.
  3. **Prisma middleware** (ou repositório base) que recusa queries sem `tenantId`.
- Fase 2: **Postgres RLS** como rede de segurança no nível do banco.

## 2. Resolução de tenant no site público (por hostname)

```
Request → apps/site middleware lê o header Host
  ├─ {slug}.imobimaster.com.br   → busca Tenant por slug
  └─ centralimoveis.com.br       → busca Domain.hostname → tenantId
→ injeta tenantId no contexto (header/cookie) → páginas SSR/ISR buscam dados desse tenant
```

- Cachear o mapa hostname→tenant (KV/edge cache) para não bater no banco a cada request.
- 404/landing se hostname desconhecido.

## 3. Subdomínio (MVP, custo zero)

- DNS wildcard: `*.imobimaster.com.br` → app do site (Vercel).
- No onboarding o primeiro usuário (**ADMIN**) escolhe o `slug` (validar unicidade e palavras reservadas: `app`, `admin`, `www`, `api`...).

## 3.1 Painel administrativo (onde ocorre a autenticação)

- O **site público** mora no subdomínio do tenant (`{slug}.imobimaster.com.br`) e no domínio próprio do cliente. O **painel admin** mora numa **host única: `admin.imobimaster.com.br`** (app separado, sem wildcard) — é onde o login acontece.
- **Multi-tenant via picker pós-login** (padrão Google/Slack): login 1x → cookie de identidade no domínio raiz (`.imobimaster.com.br`) → o usuário escolhe a imobiliária dentre as suas memberships (`GET /api/v1/auth/memberships`) → `POST /api/v1/auth/select-tenant` grava `activeTenantId` na sessão. 1 imobiliária = entra direto; 2+ = tela de seleção. Trocar = selecionar outra (sem novo login).
- `app.imobimaster.com.br` = onboarding + landing (host neutra — o subdomínio do tenant ainda não existe ao criar a conta).
- **Domínio próprio serve só o site público**, nunca o admin (o cookie de identidade é do `.imobimaster.com.br` e não atravessa para outro domínio raiz).

## 4. Domínio próprio do cliente (sem custo por domínio) — Cloudflare for SaaS

Objetivo: o cliente registra/possui `centralimoveis.com.br` e aponta para a sua app, com SSL automático e sem você pagar por domínio.

**Fluxo:**

```
1. Admin do tenant adiciona "centralimoveis.com.br" → cria Domain(status=PENDING).
2. Sua API chama a API de Custom Hostnames do Cloudflare for SaaS → registra o hostname.
3. Você mostra ao cliente os registros DNS a criar:
   - CNAME centralimoveis.com.br → fallback origin (ex.: ssl.imobimaster.com.br)
   - (ou os registros de verificação que a Cloudflare retornar)
4. Cliente cria o CNAME no registrador dele.
5. Cloudflare valida + emite certificado → Domain.status=ACTIVE.
6. O site passa a resolver o tenant por esse hostname.
```

- **Quem registra o domínio:** o **cliente** (no nome da empresa dele). Você só fornece
  as instruções de DNS. Isso evita você virar responsável legal pelo domínio do cliente.
- **Custo:** Cloudflare for SaaS oferece custom hostnames gratuitos até um limite
  (≈100) e cobra valor baixo por hostname acima disso. SSL automático incluso.
- **Alternativa:** Vercel Domains API — funciona, mas escala pior em custo/limite para
  muitos domínios de clientes. Por isso a escolha pela Cloudflare.

## 5. Tabela Domain

- `hostname` único (gravado em minúsculas), `isPrimary`, `status` (PENDING/VERIFYING/ACTIVE/ERROR).
- Um tenant pode ter: 1 subdomínio (sempre) + N domínios próprios.
- O subdomínio `{slug}.{PLATFORM_DOMAIN}` é **gerenciado pela plataforma**: criado no onboarding, não pode ser removido nem vai para a Cloudflare for SaaS. Hostnames sob `PLATFORM_DOMAIN` são recusados em `POST /domains` (senão um tenant reservaria o subdomínio de um slug alheio). A API marca esses registros com `isPlatform: true`.
- O `isPrimary` define o canonical para SEO (evitar conteúdo duplicado). Trocar: `PATCH /domains/:id/primary` (ADMIN; só domínio ACTIVE; troca atômica).

## 6. SEO e canonical com múltiplos domínios

- Definir **um** hostname canônico por tenant: o `isPrimary` **ACTIVE**; se o principal cair de ACTIVE, o canônico volta a ser o subdomínio. A API expõe como `tenant.canonicalHost` (e em `GET /public/canonical-host`).
- `rel=canonical` sempre aponta para o canônico (`metadataBase` do layout do site); sitemap, robots e JSON-LD também.
- Redirect **301** de qualquer outro hostname do tenant para o canônico, no `middleware.ts` do site (path e query preservados; só GET/HEAD; fail-open). "Se o cliente quiser" = escolher um domínio próprio como principal — não há flag separada ([ADR-023](02-architecture.md)).

## 7. Edge cases

- Hostname removido/expirado → site cai em modo "indisponível" + alerta no admin.
- Slug trocado → manter redirect do antigo por um período.
- Tenant inadimplente (billing) → site segue no ar durante a carência e sai do ar ("site indisponível") quando ela vence ou o tenant é cancelado/suspenso — política no doc 05 §8 / [ADR-024](02-architecture.md).
