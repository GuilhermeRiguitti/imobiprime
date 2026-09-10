import { z } from 'zod';

// ─── Enums ────────────────────────────────────────────────────────────────────

// 3 níveis hierárquicos (ADMIN > MODERADOR > EDITOR) + MARKETING (especialista lateral)
export const RoleSchema = z.enum(['ADMIN', 'MODERADOR', 'EDITOR', 'MARKETING']);
export type Role = z.infer<typeof RoleSchema>;

export const TenantStatusSchema = z.enum(['PENDING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'SUSPENDED']);
export type TenantStatus = z.infer<typeof TenantStatusSchema>;

export const DomainStatusSchema = z.enum(['PENDING', 'VERIFYING', 'ACTIVE', 'ERROR']);
export type DomainStatus = z.infer<typeof DomainStatusSchema>;

export const PropertyTypeSchema = z.enum(['HOUSE', 'APARTMENT', 'LAND', 'COMMERCIAL', 'RURAL']);
export type PropertyType = z.infer<typeof PropertyTypeSchema>;

export const PropertyPurposeSchema = z.enum(['SALE', 'RENT', 'BOTH']);
export type PropertyPurpose = z.infer<typeof PropertyPurposeSchema>;

export const PropertyStatusSchema = z.enum(['ACTIVE', 'INACTIVE', 'SOLD', 'RENTED']);
export type PropertyStatus = z.infer<typeof PropertyStatusSchema>;

export const LeadStatusSchema = z.enum(['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST']);
export type LeadStatus = z.infer<typeof LeadStatusSchema>;

// ─── Auth ─────────────────────────────────────────────────────────────────────

export const LoginInputSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(1, 'Senha obrigatória'),
});
export type LoginInput = z.infer<typeof LoginInputSchema>;

export const RegisterInputSchema = z.object({
  email: z.string().email('E-mail inválido'),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
  name: z.string().min(1).optional(),
});
export type RegisterInput = z.infer<typeof RegisterInputSchema>;

export const ChangePasswordInputSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'Nova senha deve ter ao menos 8 caracteres'),
});
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>;

export const SelectTenantInputSchema = z.object({
  tenantId: z.string().min(1),
});
export type SelectTenantInput = z.infer<typeof SelectTenantInputSchema>;

export const AcceptInviteInputSchema = z.object({
  token: z.string().min(1),
  name: z.string().min(1, 'Nome obrigatório'),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
});
export type AcceptInviteInput = z.infer<typeof AcceptInviteInputSchema>;

export const ForgotPasswordInputSchema = z.object({
  email: z.string().email('E-mail inválido'),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordInputSchema>;

export const ResetPasswordInputSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordInputSchema>;

// Dev-only: simula o checkout.session.completed da Stripe (sem gateway de pagamento).
export const MockCheckoutInputSchema = z.object({
  email: z.string().email('E-mail inválido'),
});
export type MockCheckoutInput = z.infer<typeof MockCheckoutInputSchema>;

// ─── Onboarding ───────────────────────────────────────────────────────────────

export const ValidateOnboardingTokenSchema = z.object({
  token: z.string().min(1),
});
export type ValidateOnboardingToken = z.infer<typeof ValidateOnboardingTokenSchema>;

// Slugs que colidem com hosts da plataforma (doc 06 §3) — nunca podem virar subdomínio de tenant.
export const RESERVED_SLUGS = ['app', 'admin', 'www', 'api', 'ssl', 'mail', 'ftp', 'staging', 'dev'] as const;

export const CompleteOnboardingInputSchema = z.object({
  token: z.string().min(1),
  name: z.string().min(1, 'Nome obrigatório'),
  password: z.string().min(8, 'Senha deve ter ao menos 8 caracteres'),
  slug: z
    .string()
    .min(3, 'Slug deve ter ao menos 3 caracteres')
    .max(63)
    .regex(/^[a-z0-9-]+$/, 'Slug deve conter apenas letras minúsculas, números e hífens')
    .refine((v) => !v.startsWith('-') && !v.endsWith('-'), 'Slug não pode começar ou terminar com hífen')
    .refine((v) => !(RESERVED_SLUGS as readonly string[]).includes(v), 'Este slug é reservado pela plataforma'),
  tenantName: z.string().min(1, 'Nome da imobiliária obrigatório'),
  primaryColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida')
    .optional(),
});
export type CompleteOnboardingInput = z.infer<typeof CompleteOnboardingInputSchema>;

// ─── User ─────────────────────────────────────────────────────────────────────

export const UpdateUserInputSchema = z.object({
  name: z.string().min(1).optional(),
  email: z.string().email().optional(),
});
export type UpdateUserInput = z.infer<typeof UpdateUserInputSchema>;

// ─── Tenant ───────────────────────────────────────────────────────────────────

export const UpdateTenantInputSchema = z.object({
  name: z.string().min(1).optional(),
});
export type UpdateTenantInput = z.infer<typeof UpdateTenantInputSchema>;

// ─── Membership ───────────────────────────────────────────────────────────────

export const InviteMemberInputSchema = z.object({
  email: z.string().email('E-mail inválido'),
  role: RoleSchema,
});
export type InviteMemberInput = z.infer<typeof InviteMemberInputSchema>;

export const UpdateMemberRoleInputSchema = z.object({
  role: RoleSchema,
});
export type UpdateMemberRoleInput = z.infer<typeof UpdateMemberRoleInputSchema>;

// ─── Property ─────────────────────────────────────────────────────────────────

export const AddressSchema = z.object({
  zipCode: z.string().optional(),
  street: z.string().optional(),
  number: z.string().optional(),
  complement: z.string().optional(),
  neighborhood: z.string().optional(),
  city: z.string(),
  state: z.string().length(2, 'UF deve ter 2 caracteres'),
  lat: z.number().optional(),
  lng: z.number().optional(),
});
export type Address = z.infer<typeof AddressSchema>;

export const CreatePropertyInputSchema = z.object({
  title: z.string().min(1, 'Título obrigatório'),
  description: z.string().optional(),
  type: PropertyTypeSchema,
  purpose: PropertyPurposeSchema,
  price: z.number().positive().optional(),
  bedrooms: z.number().int().min(0).optional(),
  bathrooms: z.number().int().min(0).optional(),
  areaM2: z.number().positive().optional(),
  address: AddressSchema.optional(),
});
export type CreatePropertyInput = z.infer<typeof CreatePropertyInputSchema>;

export const UpdatePropertyInputSchema = CreatePropertyInputSchema.partial().extend({
  // `status` só faz sentido na atualização (criação nasce ACTIVE) — permite
  // marcar o imóvel como vendido/alugado/inativo sem mexer nos demais campos.
  status: PropertyStatusSchema.optional(),
});
export type UpdatePropertyInput = z.infer<typeof UpdatePropertyInputSchema>;

export const PropertyFiltersSchema = z.object({
  type: PropertyTypeSchema.optional(),
  purpose: PropertyPurposeSchema.optional(),
  status: PropertyStatusSchema.optional(),
  minPrice: z.coerce.number().positive().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  minBedrooms: z.coerce.number().int().min(0).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
});
export type PropertyFilters = z.infer<typeof PropertyFiltersSchema>;

// ─── Mídia do imóvel ────────────────────────────────────────────────────────────

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const CreateUploadUrlInputSchema = z.object({
  filename: z.string().min(1, 'Nome do arquivo obrigatório'),
  contentType: z
    .string()
    .regex(/^image\/(jpeg|png|webp|avif|gif)$/, 'Tipo de imagem não suportado'),
  /** Tamanho do arquivo em bytes — assinado na presigned URL (Content-Length). */
  size: z
    .number()
    .int()
    .positive()
    .max(MAX_UPLOAD_BYTES, 'Arquivo excede o limite de 10 MB'),
});
export type CreateUploadUrlInput = z.infer<typeof CreateUploadUrlInputSchema>;

export const AddMediaInputSchema = z.object({
  url: z.string().url('URL inválida'),
  alt: z.string().max(180).optional(),
});
export type AddMediaInput = z.infer<typeof AddMediaInputSchema>;

export const ReorderMediaInputSchema = z.object({
  /** IDs de PropertyMedia na nova ordem desejada. */
  ids: z.array(z.string().min(1)).min(1, 'Informe a nova ordem'),
});
export type ReorderMediaInput = z.infer<typeof ReorderMediaInputSchema>;

// ─── Lead ─────────────────────────────────────────────────────────────────────

export const CreateLeadInputSchema = z.object({
  name: z.string().min(1, 'Nome obrigatório').max(120),
  email: z.string().email().optional(),
  phone: z.string().max(30).optional(),
  message: z.string().max(2000).optional(),
  propertyId: z.string().optional(),
  source: z.string().max(60).optional(),
  utm: z.record(z.string()).optional(),
  consent: z.boolean(),
  /** Honeypot anti-spam: campo invisível no form; humano nunca preenche. */
  website: z.string().max(200).optional(),
});
export type CreateLeadInput = z.infer<typeof CreateLeadInputSchema>;

export const UpdateLeadStatusInputSchema = z.object({
  status: LeadStatusSchema,
});
export type UpdateLeadStatusInput = z.infer<typeof UpdateLeadStatusInputSchema>;

export const LeadFiltersSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: LeadStatusSchema.optional(),
  propertyId: z.string().optional(),
  source: z.string().max(60).optional(),
  /** Busca livre por nome, e-mail ou telefone. */
  q: z.string().max(120).optional(),
});
export type LeadFilters = z.infer<typeof LeadFiltersSchema>;

// ─── Branding ─────────────────────────────────────────────────────────────────

const HexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor inválida (ex.: #2563eb)');

/**
 * Nome de fonte (Google Fonts). Precisa ser restrito porque o valor é
 * interpolado no CSS do site do tenant — sem allowlist, um ADMIN poderia fechar
 * a declaração e injetar CSS arbitrário na própria vitrine. O site sanitiza de
 * novo ao montar os tokens (defesa em profundidade, ADR-018).
 */
const FontFamily = z
  .string()
  .regex(/^[A-Za-z0-9][A-Za-z0-9 _-]{0,48}$/, 'Nome de fonte inválido (ex.: Inter, Playfair Display)');

export const ThemeModeSchema = z.enum(['light', 'dark', 'auto']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

/**
 * Template da vitrine. String livre (com formato restrito) em vez de enum:
 * a lista real vive em `apps/site/src/templates/registry.ts`, e um nome
 * desconhecido cai no template padrão em vez de derrubar o site — assim
 * adicionar ou remover template não exige migração nem deploy sincronizado.
 */
export const TemplateSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{0,30}$/, 'Template inválido');
export type TemplateName = z.infer<typeof TemplateSchema>;

export const RadiusSchema = z.enum(['none', 'sm', 'md', 'lg', 'xl', 'full']);
export type Radius = z.infer<typeof RadiusSchema>;

export const HeaderStyleSchema = z.enum(['solid', 'transparent', 'minimal']);
export type HeaderStyle = z.infer<typeof HeaderStyleSchema>;

export const BannerSchema = z.object({
  imageUrl: z.string().url(),
  link: z.string().url().optional(),
  alt: z.string().optional(),
});
export type Banner = z.infer<typeof BannerSchema>;

export const SocialLinksSchema = z
  .object({
    instagram: z.string().url(),
    facebook: z.string().url(),
    whatsapp: z.string(), // telefone ou link wa.me
    youtube: z.string().url(),
    linkedin: z.string().url(),
    x: z.string().url(),
    website: z.string().url(),
  })
  .partial();
export type SocialLinks = z.infer<typeof SocialLinksSchema>;

export const UpdateBrandingInputSchema = z.object({
  // Tema
  themeMode: ThemeModeSchema.optional(),
  template: TemplateSchema.optional(),
  // Cores
  primaryColor: HexColor.optional(),
  secondaryColor: HexColor.optional(),
  accentColor: HexColor.optional(),
  backgroundColor: HexColor.optional(),
  textColor: HexColor.optional(),
  buttonColor: HexColor.optional(),
  buttonTextColor: HexColor.optional(),
  headerColor: HexColor.nullable().optional(),
  footerColor: HexColor.nullable().optional(),
  // Tipografia
  fontFamily: FontFamily.optional(),
  headingFontFamily: FontFamily.nullable().optional(),
  // Forma / estilo
  radius: RadiusSchema.optional(),
  headerStyle: HeaderStyleSchema.optional(),
  // Imagens
  logoUrl: z.string().url().nullable().optional(),
  logoDarkUrl: z.string().url().nullable().optional(),
  faviconUrl: z.string().url().nullable().optional(),
  ogImageUrl: z.string().url().nullable().optional(),
  // Conteúdo
  banners: z.array(BannerSchema).optional(),
  socialLinks: SocialLinksSchema.optional(),
});
export type UpdateBrandingInput = z.infer<typeof UpdateBrandingInputSchema>;

// ─── Domain ───────────────────────────────────────────────────────────────────

export const AddDomainInputSchema = z.object({
  hostname: z
    .string()
    .min(1)
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9\-\.]+[a-zA-Z0-9]$/, 'Hostname inválido'),
});
export type AddDomainInput = z.infer<typeof AddDomainInputSchema>;

// ─── Marketing ────────────────────────────────────────────────────────────────

export const UpdateMarketingConfigInputSchema = z.object({
  ga4Id: z.string().nullable().optional(),
  gtmId: z.string().nullable().optional(),
  metaPixelId: z.string().nullable().optional(),
  customHead: z.string().nullable().optional(),
});
export type UpdateMarketingConfigInput = z.infer<typeof UpdateMarketingConfigInputSchema>;

export const UpsertPageSeoInputSchema = z.object({
  path: z.string().startsWith('/', 'Path deve começar com /'),
  title: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  ogImage: z.string().url().nullable().optional(),
  robots: z.string().nullable().optional(),
});
export type UpsertPageSeoInput = z.infer<typeof UpsertPageSeoInputSchema>;

// ─── Shared / Pagination ──────────────────────────────────────────────────────

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

export type PaginatedResponse<T> = {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};
