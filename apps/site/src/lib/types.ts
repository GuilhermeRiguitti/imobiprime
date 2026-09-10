export interface Branding {
  themeMode: string;
  /** Nome do template da vitrine (ver src/templates/registry.ts). */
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
  radius: string;
  headerStyle: string;
  logoUrl: string | null;
  logoDarkUrl: string | null;
  faviconUrl: string | null;
  ogImageUrl: string | null;
  banners: Banner[] | null;
  socialLinks: SocialLinks | null;
}

export interface Banner {
  imageUrl: string;
  link?: string;
  alt?: string;
}

export interface SocialLinks {
  instagram?: string;
  facebook?: string;
  whatsapp?: string;
  youtube?: string;
  linkedin?: string;
  x?: string;
  website?: string;
}

export interface TenantPublic {
  id: string;
  slug: string;
  name: string;
}

export interface PageSeo {
  path: string;
  title: string | null;
  description: string | null;
  ogImage: string | null;
  robots: string | null;
}

export interface MarketingPublic {
  ga4Id: string | null;
  gtmId: string | null;
  metaPixelId: string | null;
  customHead: string | null;
  pages: PageSeo[];
}

export interface SiteConfig {
  tenant: TenantPublic;
  branding: Branding | null;
  marketing: MarketingPublic | null;
}

export interface SitemapData {
  tenant: TenantPublic;
  properties: { id: string; updatedAt: string }[];
}

export interface PropertyMedia {
  id: string;
  url: string;
  alt: string | null;
  position: number;
}

export interface Address {
  city?: string;
  state?: string;
  neighborhood?: string;
  street?: string;
  [key: string]: unknown;
}

export interface Property {
  id: string;
  title: string;
  description: string | null;
  type: string;
  purpose: string;
  price: string | null; // Decimal serializado
  bedrooms: number | null;
  bathrooms: number | null;
  areaM2: number | null;
  address: Address | null;
  status: string;
  media: PropertyMedia[];
}

export interface Paginated<T> {
  tenant: TenantPublic;
  data: T[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}
