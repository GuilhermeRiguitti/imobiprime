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

## 3. Esquema Prisma de referência (esboço — não é final)

> Apenas estrutura para guiar; ajustar índices, enums e campos no desenvolvimento.

```prisma
model Tenant {
  id           String   @id @default(cuid())
  slug         String   @unique          // subdomínio
  name         String
  status       TenantStatus @default(PENDING)
  pastDueSince DateTime?                 // início da inadimplência atual (base da carência, ADR-024)
  createdAt    DateTime @default(now())
  memberships  Membership[]
  subscription Subscription?
  branding     Branding?
  domains      Domain[]
  properties   Property[]
  listings     Listing[]
  leads        Lead[]
  marketing    MarketingConfig?
}

model User {
  id           String   @id @default(cuid())
  email        String   @unique
  passwordHash String?
  name         String?
  memberships  Membership[]
  createdAt    DateTime @default(now())
}

model Membership {
  id        String   @id @default(cuid())
  userId    String
  tenantId  String
  role      Role     @default(EDITOR)
  user      User     @relation(fields: [userId], references: [id])
  tenant    Tenant   @relation(fields: [tenantId], references: [id])
  @@unique([userId, tenantId])
  @@index([tenantId])
}

// 3 níveis hierárquicos (ADMIN > MODERADOR > EDITOR) + MARKETING (especialista lateral)
enum Role { ADMIN MODERADOR EDITOR MARKETING }
enum TenantStatus { PENDING ACTIVE PAST_DUE CANCELED SUSPENDED }

model Subscription {
  id                   String   @id @default(cuid())
  tenantId             String   @unique
  stripeCustomerId     String   @unique
  stripeSubscriptionId String   @unique
  priceId              String
  status               String   // espelha status da Stripe
  currentPeriodEnd     DateTime?
  tenant               Tenant   @relation(fields: [tenantId], references: [id])
}

model OnboardingToken {
  id        String   @id @default(cuid())
  token     String   @unique
  tenantId  String
  email     String
  expiresAt DateTime
  usedAt    DateTime?
  createdAt DateTime @default(now())
}

model Domain {
  id        String   @id @default(cuid())
  tenantId  String
  hostname  String   @unique
  isPrimary Boolean  @default(false)
  status    DomainStatus @default(PENDING) // PENDING, VERIFYING, ACTIVE, ERROR
  tenant    Tenant   @relation(fields: [tenantId], references: [id])
  @@index([tenantId])
}
enum DomainStatus { PENDING VERIFYING ACTIVE ERROR }

model Branding {
  id              String  @id @default(cuid())
  tenantId        String  @unique
  themeMode       String  @default("light")   // light|dark|auto
  template        String  @default("classic") // layout da vitrine (registry no apps/site)
  // cores (hex)
  primaryColor    String  @default("#2563eb")
  secondaryColor  String  @default("#1e293b")
  accentColor     String  @default("#0ea5e9")
  backgroundColor String  @default("#ffffff")
  textColor       String  @default("#0f172a")
  buttonColor     String  @default("#2563eb")
  buttonTextColor String  @default("#ffffff")
  headerColor     String?
  footerColor     String?
  // tipografia (Google Fonts)
  fontFamily        String  @default("Inter")
  headingFontFamily String?
  // forma/estilo
  radius      String  @default("md")     // none|sm|md|lg|xl|full
  headerStyle String  @default("solid")  // solid|transparent|minimal
  // imagens
  logoUrl     String?
  logoDarkUrl String?
  faviconUrl  String?
  ogImageUrl  String?
  // conteúdo
  banners     Json?    // [{imageUrl, link, alt}]
  socialLinks Json?    // { instagram, facebook, whatsapp, youtube, linkedin, x, website }
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
}

model Property {
  id          String   @id @default(cuid())
  tenantId    String
  title       String
  description String?
  type        String   // casa, apto, terreno...
  purpose     String   // venda, aluguel
  price       Decimal?
  bedrooms    Int?
  bathrooms   Int?
  areaM2      Float?
  address     Json?    // cep, rua, cidade, uf, geo
  status      String   @default("ACTIVE")
  media       PropertyMedia[]
  listings    Listing[]
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  createdAt   DateTime @default(now())
  @@index([tenantId])
}

model PropertyMedia {
  id         String  @id @default(cuid())
  propertyId String
  url        String
  alt        String?
  position   Int     @default(0)
  property   Property @relation(fields: [propertyId], references: [id])
}

model Listing {
  id         String  @id @default(cuid())
  tenantId   String
  propertyId String
  agentId    String  // User
  status     String  @default("PUBLISHED")
  createdAt  DateTime @default(now())
  property   Property @relation(fields: [propertyId], references: [id])
  @@index([tenantId])
  @@index([agentId])
}

model Lead {
  id          String  @id @default(cuid())
  tenantId    String
  name        String
  email       String?
  phone       String?
  message     String?
  propertyId  String?
  source      String?  // form, whatsapp...
  utm         Json?
  consent     Boolean  @default(false)
  status      String   @default("NEW")
  createdAt   DateTime @default(now())
  @@index([tenantId])
}

model MarketingConfig {
  id          String  @id @default(cuid())
  tenantId    String  @unique
  ga4Id       String?
  gtmId       String?
  metaPixelId String?
  customHead  String?   // scripts injetados c/ consentimento
  pages       PageSeo[]
}

model PageSeo {
  id          String @id @default(cuid())
  configId    String
  path        String  // "/", "/imoveis", ...
  title       String?
  description String?
  ogImage     String?
  robots      String?
  @@unique([configId, path])
}

model ConsentRecord {
  id        String   @id @default(cuid())
  tenantId  String
  subject   String   // email/identificador do titular
  purpose   String   // cookies_analytics, marketing, lead...
  granted   Boolean
  ip        String?
  userAgent String?
  createdAt DateTime @default(now())
  @@index([tenantId])
}

model AuditLog {
  id        String   @id @default(cuid())
  tenantId  String?
  actorId   String?
  action    String
  target    String?
  metadata  Json?
  createdAt DateTime @default(now())
  @@index([tenantId])
}

model WebhookEvent {
  id          String   @id          // event.id da Stripe
  type        String
  processedAt DateTime @default(now())
}
```

## 4. Notas

- **Soft delete + retenção:** considerar `deletedAt` em Lead/User para atender LGPD sem perder integridade.
- **Índices por `tenantId`** em todas as tabelas multi-tenant.
- **RLS (fase 2):** mover isolamento para o Postgres via Row-Level Security.
- **Decimais de preço:** usar `Decimal`, nunca `Float`.
