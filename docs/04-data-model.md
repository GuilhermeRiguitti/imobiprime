# 04 — Modelo de Dados

## 1. Entidades principais

- **Tenant** — a imobiliária. Raiz do isolamento.
- **User** — pessoa (global; um e-mail pode estar em vários tenants).
- **Membership** — vínculo User↔Tenant **com role** (RBAC).
- **Subscription** — assinatura Stripe ligada ao Tenant (1:1).
- **OnboardingToken** — token de uso único para ativar o tenant após o checkout.
- **Domain** — hostnames do tenant (subdomínio + domínio próprio).
- **Branding** — config visual do tenant (paleta, tipografia, imagens e o `template` da vitrine).
- **Property** — imóvel (pertence ao Tenant).
- **PropertyMedia** — imagens/mídia do imóvel.
- **Listing** — anúncio (pertence ao User/corretor, referencia um Property).
- **Lead** — contato captado no site público.
- **MarketingConfig** / **PageSeo** — SEO e tracking por tenant/página.
- **ConsentRecord** — registro de consentimento (LGPD).
- **AuditLog** — auditoria de ações sensíveis.
- **WebhookEvent** — idempotência de eventos Stripe.
- **ActionToken** — token de uso único para convite de equipe e reset de senha (ADR-014).
- **PrivacyRequest** — pedido do titular de um lead (LGPD Art. 18); guarda só o hash do token de confirmação (ADR-025).

## 2. Diagrama de relações (texto)

```
Tenant 1───* Membership *───1 User
Tenant 1───1 Subscription
Tenant 1───1 Branding
Tenant 1───* Domain
Tenant 1───* Property 1───* PropertyMedia
Tenant 1───* Listing  *───1 User (corretor)   Listing *───1 Property
Tenant 1───* Lead     Lead *───0..1 Property
Tenant 1───1 MarketingConfig 1───* PageSeo
Tenant 1───* ConsentRecord
Tenant 1───* AuditLog
```

## 3. Esquema

A fonte única é [`apps/api/prisma/schema.prisma`](../apps/api/prisma/schema.prisma) — campos, tipos, enums e índices vivem **só lá** (este doc tinha uma cópia do schema que ficou defasada: faltava o `ActionToken` inteiro). Aqui ficam apenas as entidades (§1), as relações (§2) e as regras que o schema sozinho não explica (§4).

## 4. Notas

- **Soft delete + retenção:** considerar `deletedAt` em Lead/User para atender LGPD sem perder integridade.
- **Índices por `tenantId`** em todas as tabelas multi-tenant.
- **RLS (fase 2):** mover isolamento para o Postgres via Row-Level Security.
- **Decimais de preço:** usar `Decimal`, nunca `Float`.
- **`Tenant.leadRetentionMonths`:** retenção de leads do tenant (6–120 meses; `null` = padrão da plataforma) — ADR-026.
- **`Tenant.pastDueSince`:** início da inadimplência atual, base da carência de billing — gravado só na entrada em PAST_DUE (ADR-024).
- **`Domain.isPrimary`:** exatamente um por tenant; só domínio ACTIVE pode ser principal (ADR-023).
