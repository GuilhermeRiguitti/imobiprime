export type Role = 'ADMIN' | 'MODERADOR' | 'EDITOR' | 'MARKETING';

export type TenantStatus = 'PENDING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

export interface Membership {
  tenantId: string;
  slug: string;
  name: string;
  status: TenantStatus;
  role: Role;
}

export interface ActiveTenant {
  tenantId: string;
  slug: string;
  name: string;
  role: Role;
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

/** Resposta de GET /branding (tenant ativo da sessão). */
export interface Branding {
  themeMode: ThemeMode;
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
}

/** Payload de PATCH /branding — todos os campos opcionais (parcial). */
export type UpdateBrandingInput = Partial<{
  themeMode: ThemeMode;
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
}>;
