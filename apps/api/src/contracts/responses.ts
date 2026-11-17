import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  HEADER_STYLES,
  PROPERTY_PURPOSES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  RADII,
  THEME_MODES,
  asEnum,
  type HeaderStyle,
  type PropertyPurpose,
  type PropertyStatus,
  type PropertyType,
  type Radius,
  type ThemeMode,
} from './enums';

/**
 * DTOs de RESPOSTA.
 *
 * Antes da migração o contrato só descrevia entradas — as respostas eram
 * "o que o Prisma devolver", e os frontends mantinham cópias escritas à mão
 * torcendo para acertar. São estas classes que dão forma ao `components.schemas`
 * do OpenAPI e, por consequência, aos tipos gerados no site (ADR-022).
 *
 * Servem à documentação: não são instanciadas nem usadas para serializar. Se um
 * campo mudar no Prisma, ele muda aqui no mesmo passo — é isso que o check de
 * drift no CI protege.
 */

export class TenantPublicResponse {
  @ApiProperty() id!: string;
  @ApiProperty() slug!: string;
  @ApiProperty() name!: string;

  @ApiProperty({
    description:
      'Hostname canônico do site (doc 06 §6): o domínio principal se estiver ACTIVE, ' +
      'senão o subdomínio da plataforma. Base de rel=canonical, sitemap e redirect 301.',
    example: 'centralimoveis.com.br',
  })
  canonicalHost!: string;
}

/** `GET /public/canonical-host` — consulta leve usada pelo middleware do site. */
export class PublicCanonicalHostResponse {
  @ApiProperty({ example: 'centralimoveis.com.br' }) canonicalHost!: string;
}

export class BrandingResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;

  @ApiProperty({ enum: asEnum(THEME_MODES) }) themeMode!: ThemeMode;
  @ApiProperty({ example: 'classic' }) template!: string;

  @ApiProperty() primaryColor!: string;
  @ApiProperty() secondaryColor!: string;
  @ApiProperty() accentColor!: string;
  @ApiProperty() backgroundColor!: string;
  @ApiProperty() textColor!: string;
  @ApiProperty() buttonColor!: string;
  @ApiProperty() buttonTextColor!: string;
  @ApiProperty({ nullable: true, type: String }) headerColor!: string | null;
  @ApiProperty({ nullable: true, type: String }) footerColor!: string | null;

  @ApiProperty() fontFamily!: string;
  @ApiProperty({ nullable: true, type: String }) headingFontFamily!: string | null;

  @ApiProperty({ enum: asEnum(RADII) }) radius!: Radius;
  @ApiProperty({ enum: asEnum(HEADER_STYLES) }) headerStyle!: HeaderStyle;

  @ApiProperty({ nullable: true, type: String }) logoUrl!: string | null;
  @ApiProperty({ nullable: true, type: String }) logoDarkUrl!: string | null;
  @ApiProperty({ nullable: true, type: String }) faviconUrl!: string | null;
  @ApiProperty({ nullable: true, type: String }) ogImageUrl!: string | null;

  @ApiProperty({ type: () => [BannerResponse], nullable: true })
  banners!: BannerResponse[] | null;

  @ApiProperty({ type: () => SocialLinksResponse, nullable: true })
  socialLinks!: SocialLinksResponse | null;

  @ApiProperty({ type: () => SiteContentResponse, nullable: true })
  content!: SiteContentResponse | null;

  @ApiProperty({ type: () => ContactInfoResponse, nullable: true })
  contactInfo!: ContactInfoResponse | null;

  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

/** Textos da vitrine (ADR-031). Ausente = bloco oculto, nunca texto genérico. */
export class SiteContentResponse {
  @ApiPropertyOptional() heroTitle?: string;
  @ApiPropertyOptional() heroSubtitle?: string;
  @ApiPropertyOptional() featuredTitle?: string;
  @ApiPropertyOptional() featuredDescription?: string;
  @ApiPropertyOptional() contactTitle?: string;
  @ApiPropertyOptional() contactText?: string;
  @ApiPropertyOptional() aboutText?: string;
}

export class ContactInfoResponse {
  @ApiPropertyOptional() creci?: string;
  @ApiPropertyOptional() phone?: string;
  @ApiPropertyOptional({ format: 'email' }) email?: string;
  @ApiPropertyOptional() address?: string;
  @ApiPropertyOptional() businessHours?: string;
}

export class BannerResponse {
  @ApiProperty({ format: 'uri' }) imageUrl!: string;
  @ApiPropertyOptional({ format: 'uri' }) link?: string;
  @ApiPropertyOptional() alt?: string;
}

/**
 * Redes sociais com os campos nomeados — e não um `Record<string, string>`.
 * O mapa genérico documentaria menos e faria o site perder a tipagem de cada
 * rede (o rodapé itera sobre chaves conhecidas para montar os rótulos).
 */
export class SocialLinksResponse {
  @ApiPropertyOptional({ format: 'uri' }) instagram?: string;
  @ApiPropertyOptional({ format: 'uri' }) facebook?: string;
  @ApiPropertyOptional({ description: 'Telefone ou link wa.me' }) whatsapp?: string;
  @ApiPropertyOptional({ format: 'uri' }) youtube?: string;
  @ApiPropertyOptional({ format: 'uri' }) linkedin?: string;
  @ApiPropertyOptional({ format: 'uri' }) x?: string;
  @ApiPropertyOptional({ format: 'uri' }) website?: string;
}

export class PageSeoResponse {
  @ApiProperty() path!: string;
  @ApiProperty({ nullable: true, type: String }) title!: string | null;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;
  @ApiProperty({ nullable: true, type: String }) ogImage!: string | null;
  @ApiProperty({ nullable: true, type: String }) robots!: string | null;
}

export class MarketingPublicResponse {
  @ApiProperty({ nullable: true, type: String }) ga4Id!: string | null;
  @ApiProperty({ nullable: true, type: String }) gtmId!: string | null;
  @ApiProperty({ nullable: true, type: String }) metaPixelId!: string | null;
  @ApiProperty({ nullable: true, type: String }) customHead!: string | null;
  @ApiProperty({ type: () => [PageSeoResponse] }) pages!: PageSeoResponse[];
}

/** `GET /public/site` — o que o layout do site consome a cada request. */
export class PublicSiteResponse {
  @ApiProperty({ type: () => TenantPublicResponse }) tenant!: TenantPublicResponse;

  @ApiProperty({ type: () => BrandingResponse, nullable: true })
  branding!: BrandingResponse | null;

  @ApiProperty({ type: () => MarketingPublicResponse, nullable: true })
  marketing!: MarketingPublicResponse | null;
}

/**
 * `Property.address` é coluna Json no Prisma, então nem tudo é garantido — mas
 * documentar os campos que a vitrine realmente lê vale mais do que um objeto
 * livre, que chegaria no site como `unknown` e forçaria cast em cada uso.
 */
export class AddressResponse {
  @ApiPropertyOptional() zipCode?: string;
  @ApiPropertyOptional() street?: string;
  @ApiPropertyOptional() number?: string;
  @ApiPropertyOptional() complement?: string;
  @ApiPropertyOptional() neighborhood?: string;
  @ApiPropertyOptional() city?: string;
  @ApiPropertyOptional({ example: 'MG' }) state?: string;
  @ApiPropertyOptional() lat?: number;
  @ApiPropertyOptional() lng?: number;
}

export class PropertyMediaResponse {
  @ApiProperty() id!: string;
  @ApiProperty() url!: string;
  @ApiProperty({ nullable: true, type: String }) alt!: string | null;
  @ApiProperty() position!: number;
}

export class PropertyResponse {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ nullable: true, type: String }) description!: string | null;

  @ApiProperty({ enum: asEnum(PROPERTY_TYPES) }) type!: PropertyType;
  @ApiProperty({ enum: asEnum(PROPERTY_PURPOSES) }) purpose!: PropertyPurpose;
  @ApiProperty({ enum: asEnum(PROPERTY_STATUSES) }) status!: PropertyStatus;

  /** Decimal do Prisma serializa como string no JSON — não como number. */
  @ApiProperty({ nullable: true, type: String, example: '450000' })
  price!: string | null;

  @ApiProperty({ nullable: true, type: Number }) bedrooms!: number | null;
  @ApiProperty({ nullable: true, type: Number }) bathrooms!: number | null;
  @ApiProperty({ nullable: true, type: Number }) areaM2!: number | null;

  @ApiProperty({ type: () => AddressResponse, nullable: true })
  address!: AddressResponse | null;

  @ApiProperty({ type: () => [PropertyMediaResponse] }) media!: PropertyMediaResponse[];

  @ApiProperty({ format: 'date-time' }) createdAt!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

export class PaginationMeta {
  @ApiProperty() total!: number;
  @ApiProperty() page!: number;
  @ApiProperty() limit!: number;
  @ApiProperty() totalPages!: number;
}

/** `GET /public/properties` */
export class PublicPropertyListResponse {
  @ApiProperty({ type: () => TenantPublicResponse }) tenant!: TenantPublicResponse;
  @ApiProperty({ type: () => [PropertyResponse] }) data!: PropertyResponse[];
  @ApiProperty({ type: () => PaginationMeta }) meta!: PaginationMeta;
}

/** `GET /public/properties/:id` */
export class PublicPropertyResponse {
  @ApiProperty({ type: () => TenantPublicResponse }) tenant!: TenantPublicResponse;
  @ApiProperty({ type: () => PropertyResponse }) property!: PropertyResponse;
}

export class SitemapEntry {
  @ApiProperty() id!: string;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}

/** `GET /public/sitemap` */
export class PublicSitemapResponse {
  @ApiProperty({ type: () => TenantPublicResponse }) tenant!: TenantPublicResponse;
  @ApiProperty({ type: () => [SitemapEntry] }) properties!: SitemapEntry[];
}

/** `POST /leads` (captação pública) */
export class CreateLeadResponse {
  @ApiProperty() id!: string;
  @ApiProperty({ example: true }) ok!: boolean;
}

/** Presigned upload — `POST /branding/upload-url` e mídia de imóvel. */
export class PresignedUploadResponse {
  @ApiProperty({ nullable: true, type: String }) uploadUrl!: string | null;
  @ApiProperty() publicUrl!: string;
  @ApiPropertyOptional({ description: 'true quando o R2 não está configurado' })
  mock?: boolean;
}

// ── LGPD — pedidos do titular ────────────────────────────────────────────────

/** Resposta genérica: nunca revela se o e-mail tem dados no tenant. */
export class PrivacyRequestAcceptedResponse {
  @ApiProperty({ example: true }) ok!: boolean;
}

export class PrivacyRequestVerifiedResponse {
  @ApiProperty({ example: true }) ok!: boolean;
  @ApiProperty({ description: 'Imobiliária responsável (controladora) pelo pedido.' })
  tenantName!: string;
}
