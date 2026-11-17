export type Role = 'ADMIN' | 'MODERADOR' | 'EDITOR' | 'MARKETING';

export type TenantStatus = 'PENDING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  /** Operador da plataforma (super-admin): habilita o painel /platform. */
  isPlatformAdmin?: boolean;
}

/**
 * Estado de acesso por billing (API: common/billing-access.ts, ADR-024).
 * grace = pagamento falhou, ainda na carência; locked = carência vencida,
 * só a assinatura responde (o resto dá 402 BILLING_LOCKED).
 */
export type BillingAccessLevel = 'full' | 'grace' | 'locked' | 'blocked' | 'pending';

export interface TenantBilling {
  access: BillingAccessLevel;
  /** ISO — fim da carência, só em grace/locked. */
  graceEndsAt: string | null;
}

export interface Membership {
  tenantId: string;
  slug: string;
  name: string;
  status: TenantStatus;
  role: Role;
  billing: TenantBilling;
}

export interface ActiveTenant {
  tenantId: string;
  slug: string;
  name: string;
  role: Role;
  billing: TenantBilling;
}

/** Resposta de GET /auth/me — bootstrap da sessão. */
export interface SessionProfile {
  user: SessionUser | null;
  memberships: Membership[];
  activeTenant: ActiveTenant | null;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface OnboardingValidation {
  valid: boolean;
  email: string;
  expiresAt: string;
}

export interface CompleteOnboardingInput {
  token: string;
  name: string;
  password: string;
  slug: string;
  tenantName: string;
  primaryColor?: string;
}

export type ThemeMode = 'light' | 'dark' | 'auto';
export type Radius = 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'full';
export type HeaderStyle = 'solid' | 'transparent' | 'minimal';

export interface BrandingBanner {
  imageUrl: string;
  link?: string;
  alt?: string;
}

export interface BrandingSocialLinks {
  instagram?: string;
  facebook?: string;
  whatsapp?: string;
  youtube?: string;
  linkedin?: string;
  x?: string;
  website?: string;
}

/** Textos da vitrine (ADR-031). Chave ausente = bloco oculto no site. */
export interface BrandingContent {
  heroTitle?: string;
  heroSubtitle?: string;
  featuredTitle?: string;
  featuredDescription?: string;
  contactTitle?: string;
  contactText?: string;
  aboutText?: string;
}

/** Dados de contato e confiança exibidos no site. */
export interface BrandingContactInfo {
  creci?: string;
  phone?: string;
  email?: string;
  address?: string;
  businessHours?: string;
}

/** Resposta de GET /branding (tenant ativo da sessão). */
export interface Branding {
  themeMode: ThemeMode;
  template: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  buttonColor: string;
  buttonTextColor: string;
  headerColor: string | null;
  footerColor: string | null;
  fontFamily: string;
  headingFontFamily: string | null;
  radius: Radius;
  headerStyle: HeaderStyle;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  banners: BrandingBanner[] | null;
  socialLinks: BrandingSocialLinks | null;
  content: BrandingContent | null;
  contactInfo: BrandingContactInfo | null;
}

// ── Imóveis ───────────────────────────────────────────────────────────────────

export type PropertyType = 'HOUSE' | 'APARTMENT' | 'LAND' | 'COMMERCIAL' | 'RURAL';
export type PropertyPurpose = 'SALE' | 'RENT' | 'BOTH';
export type PropertyStatus = 'ACTIVE' | 'INACTIVE' | 'SOLD' | 'RENTED';

export interface PropertyAddress {
  zipCode?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city: string;
  state: string;
  lat?: number;
  lng?: number;
}

export interface PropertyMedia {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

/** Resposta de POST /properties/:id/media/upload-url. */
export interface PresignedUpload {
  /** URL para PUT direto do arquivo (vazia no modo mock). */
  uploadUrl: string;
  /** URL pública final do objeto, registrada como mídia. */
  publicUrl: string;
  key: string;
  /** true quando a API está sem credenciais R2 (placeholder, sem upload real). */
  mock: boolean;
}

export interface Property {
  id: string;
  tenantId: string;
  title: string;
  description: string | null;
  type: PropertyType;
  purpose: PropertyPurpose;
  /** Prisma Decimal serializado como string no JSON. */
  price: string | number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  areaM2: number | null;
  address: PropertyAddress | null;
  status: PropertyStatus;
  media: PropertyMedia[];
  createdAt: string;
  updatedAt: string;
}

/** Payload de POST /properties. */
export interface CreatePropertyInput {
  title: string;
  description?: string;
  type: PropertyType;
  purpose: PropertyPurpose;
  price?: number;
  bedrooms?: number;
  bathrooms?: number;
  areaM2?: number;
  address?: PropertyAddress;
}

/** Payload de PATCH /properties/:id (parcial; `status` editável só na atualização). */
export type UpdatePropertyInput = Partial<CreatePropertyInput> & { status?: PropertyStatus };

export interface PropertyFilters {
  type?: PropertyType;
  purpose?: PropertyPurpose;
  status?: PropertyStatus;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

// ── Leads ─────────────────────────────────────────────────────────────────────

export type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'CONVERTED' | 'LOST';

export interface Lead {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  message: string | null;
  propertyId: string | null;
  source: string | null;
  utm: Record<string, string> | null;
  consent: boolean;
  status: LeadStatus;
  createdAt: string;
  updatedAt: string;
  property: { id?: string; title: string } | null;
}

export interface LeadFilters {
  status?: LeadStatus;
  propertyId?: string;
  source?: string;
  q?: string;
}

// ── Equipe ────────────────────────────────────────────────────────────────────

/** Item de GET /memberships (membro do tenant ativo). */
export interface TeamMember {
  id: string;
  role: Role;
  createdAt: string;
  user: { id: string; email: string; name: string | null };
}

// ── Marketing / SEO ───────────────────────────────────────────────────────────

export interface PageSeo {
  id: string;
  path: string;
  title: string | null;
  description: string | null;
  ogImage: string | null;
  robots: string | null;
}

export interface MarketingConfig {
  id: string;
  ga4Id: string | null;
  gtmId: string | null;
  metaPixelId: string | null;
  customHead: string | null;
  pages: PageSeo[];
}

export interface UpsertPageSeoInput {
  path: string;
  title?: string | null;
  description?: string | null;
  ogImage?: string | null;
  robots?: string | null;
}

// ── Domínios ──────────────────────────────────────────────────────────────────

export type DomainStatus = 'PENDING' | 'VERIFYING' | 'ACTIVE' | 'ERROR';

export interface Domain {
  id: string;
  hostname: string;
  isPrimary: boolean;
  status: DomainStatus;
  createdAt: string;
  /** Subdomínio da plataforma: gerenciado por ela, não pode ser removido. */
  isPlatform: boolean;
  /** Registros que o cliente cria no DNS dele; vazio quando ACTIVE ou plataforma. */
  dnsRecords: DnsRecord[];
}

export interface DnsRecord {
  type: 'A' | 'CNAME' | 'TXT';
  /** Relativo à zona do cliente (`@` = raiz). */
  name: string;
  value: string;
}

// ── Billing ───────────────────────────────────────────────────────────────────

export interface PlanLimits {
  maxProperties: number;
  maxUsers: number;
  monthlyAmount?: number;
}

export interface PlanUsage {
  properties: number;
  users: number;
}

export interface Subscription {
  id: string;
  priceId: string;
  status: string;
  currentPeriodStart: string | null;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  limits: PlanLimits;
  usage: PlanUsage;
}

// ── Métricas ──────────────────────────────────────────────────────────────────

export interface MetricsOverview {
  activeProperties: number;
  totalLeads: number;
  leadsLast30d: number;
  funnel: { status: LeadStatus; count: number }[];
  sources: { source: string; count: number }[];
  topProperties: { propertyId: string | null; title: string; leads: number }[];
  recentLeads: { id: string; name: string; status: LeadStatus; createdAt: string }[];
}

// ── Plataforma (super-admin) ──────────────────────────────────────────────────

export interface PlatformTenant {
  id: string;
  slug: string;
  name: string;
  status: TenantStatus;
  createdAt: string;
  subscription: { status: string; priceId: string; currentPeriodEnd: string | null } | null;
  counts: { members: number; properties: number; leads: number };
}

export interface PlatformMetrics {
  tenants: { status: TenantStatus; count: number }[];
  activeSubscriptions: number;
  estimatedMrr: number;
  plans: { priceId: string; subscriptions: number; monthlyAmount: number }[];
  totalLeads: number;
  leadsLast30d: number;
}

/** Payload de PATCH /branding — todos os campos opcionais (parcial). */
export type UpdateBrandingInput = Partial<{
  themeMode: ThemeMode;
  template: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  buttonColor: string;
  buttonTextColor: string;
  headerColor: string | null;
  footerColor: string | null;
  fontFamily: string;
  headingFontFamily: string | null;
  radius: Radius;
  headerStyle: HeaderStyle;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  banners: BrandingBanner[];
  socialLinks: BrandingSocialLinks;
  content: BrandingContent;
  contactInfo: BrandingContactInfo;
}>;

// ── LGPD — pedidos de titular (API: modules/privacy, ADR-025) ────────────────

export type PrivacyRequestType =
  | 'ACCESS'
  | 'CORRECTION'
  | 'DELETION'
  | 'PORTABILITY'
  | 'CONSENT_REVOCATION';

export type PrivacyRequestStatus = 'PENDING_VERIFICATION' | 'OPEN' | 'COMPLETED' | 'REJECTED';

export interface PrivacyRequest {
  id: string;
  email: string;
  name: string | null;
  type: PrivacyRequestType;
  details: string | null;
  status: PrivacyRequestStatus;
  verifiedAt: string | null;
  dueAt: string | null;
  resolvedAt: string | null;
  resolutionNote: string | null;
  createdAt: string;
}

export interface PrivacySubjectData {
  leads: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    message: string | null;
    source: string | null;
    status: string;
    consent: boolean;
    createdAt: string;
    deletedAt: string | null;
    property: { title: string } | null;
  }[];
  consents: { purpose: string; granted: boolean; createdAt: string }[];
}
