import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsEmail,
  IsIn,
  MaxLength,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  ValidateNested,
} from 'class-validator';
import {
  HEADER_STYLES,
  RADII,
  THEME_MODES,
  asEnum,
  type HeaderStyle,
  type Radius,
  type ThemeMode,
} from '../enums';
import { FONT_FAMILY_REGEX, HEX_COLOR_REGEX, IsOptionalNotNull, TEMPLATE_REGEX } from '../common';

export class Banner {
  @ApiProperty({ format: 'uri' })
  @IsUrl()
  imageUrl!: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  link?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  alt?: string;
}

export class SocialLinks {
  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  instagram?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  facebook?: string;

  /** Telefone ou link wa.me — não é URL obrigatoriamente. */
  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  whatsapp?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  youtube?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  linkedin?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  x?: string;

  @ApiPropertyOptional({ format: 'uri' })
  @IsOptionalNotNull()
  @IsUrl()
  website?: string;
}

/**
 * Limites dos textos da vitrine. Moram aqui (e são exportados) porque o admin
 * espelha os mesmos números no contador de caracteres de cada campo.
 */
export const SITE_CONTENT_LIMITS = {
  heroTitle: 90,
  heroSubtitle: 200,
  featuredTitle: 60,
  featuredDescription: 200,
  contactTitle: 80,
  contactText: 400,
  aboutText: 400,
} as const;

export const CONTACT_INFO_LIMITS = {
  creci: 30,
  phone: 30,
  email: 120,
  address: 200,
  businessHours: 120,
} as const;

/**
 * Textos da vitrine escritos pelo lojista (ADR-031). Todos opcionais: campo
 * ausente = bloco oculto no site, nunca texto genérico no lugar.
 */
export class SiteContent {
  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.heroTitle })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.heroTitle)
  heroTitle?: string;

  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.heroSubtitle })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.heroSubtitle)
  heroSubtitle?: string;

  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.featuredTitle })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.featuredTitle)
  featuredTitle?: string;

  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.featuredDescription })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.featuredDescription)
  featuredDescription?: string;

  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.contactTitle })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.contactTitle)
  contactTitle?: string;

  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.contactText })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.contactText)
  contactText?: string;

  @ApiPropertyOptional({ maxLength: SITE_CONTENT_LIMITS.aboutText })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(SITE_CONTENT_LIMITS.aboutText)
  aboutText?: string;
}

/** Dados de contato e confiança da imobiliária exibidos no site. */
export class ContactInfo {
  @ApiPropertyOptional({ maxLength: CONTACT_INFO_LIMITS.creci, example: 'CRECI 12345-J' })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(CONTACT_INFO_LIMITS.creci)
  creci?: string;

  @ApiPropertyOptional({ maxLength: CONTACT_INFO_LIMITS.phone })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(CONTACT_INFO_LIMITS.phone)
  phone?: string;

  @ApiPropertyOptional({ maxLength: CONTACT_INFO_LIMITS.email, format: 'email' })
  @IsOptionalNotNull()
  @IsEmail()
  @MaxLength(CONTACT_INFO_LIMITS.email)
  email?: string;

  @ApiPropertyOptional({ maxLength: CONTACT_INFO_LIMITS.address })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(CONTACT_INFO_LIMITS.address)
  address?: string;

  @ApiPropertyOptional({ maxLength: CONTACT_INFO_LIMITS.businessHours })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(CONTACT_INFO_LIMITS.businessHours)
  businessHours?: string;
}

/** Cor hex obrigatória quando presente; aceita null onde o schema permitia. */
const hexMessage = { message: 'Cor inválida (ex.: #2563eb)' };
const fontMessage = { message: 'Nome de fonte inválido (ex.: Inter, Playfair Display)' };

export class UpdateBrandingInput {
  // ── Tema ──
  @ApiPropertyOptional({ enum: asEnum(THEME_MODES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(THEME_MODES))
  themeMode?: ThemeMode;

  /**
   * Template da vitrine. Formato restrito em vez de enum: a lista real vive em
   * `apps/site/src/templates/registry.ts`, e um nome desconhecido cai no
   * template padrão em vez de derrubar o site — assim adicionar ou remover
   * template não exige migração nem deploy sincronizado.
   */
  @ApiPropertyOptional({ example: 'classic' })
  @IsOptionalNotNull()
  @Matches(TEMPLATE_REGEX, { message: 'Template inválido' })
  template?: string;

  // ── Cores ──
  @ApiPropertyOptional({ example: '#2563eb' })
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  primaryColor?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  secondaryColor?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  accentColor?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  backgroundColor?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  textColor?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  buttonColor?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  buttonTextColor?: string;

  // Nulável: `null` limpa o campo e faz o site derivar a cor do tema.
  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  headerColor?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Matches(HEX_COLOR_REGEX, hexMessage)
  footerColor?: string | null;

  // ── Tipografia ──
  @ApiPropertyOptional({ example: 'Inter' })
  @IsOptionalNotNull()
  @Matches(FONT_FAMILY_REGEX, fontMessage)
  fontFamily?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Matches(FONT_FAMILY_REGEX, fontMessage)
  headingFontFamily?: string | null;

  // ── Forma / estilo ──
  @ApiPropertyOptional({ enum: asEnum(RADII) })
  @IsOptionalNotNull()
  @IsIn(asEnum(RADII))
  radius?: Radius;

  @ApiPropertyOptional({ enum: asEnum(HEADER_STYLES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(HEADER_STYLES))
  headerStyle?: HeaderStyle;

  // ── Imagens ──
  @ApiPropertyOptional({ format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl()
  logoUrl?: string | null;

  @ApiPropertyOptional({ format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl()
  logoDarkUrl?: string | null;

  @ApiPropertyOptional({ format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl()
  faviconUrl?: string | null;

  @ApiPropertyOptional({ format: 'uri', nullable: true })
  @IsOptional()
  @IsUrl()
  ogImageUrl?: string | null;

  // ── Conteúdo ──
  @ApiPropertyOptional({ type: () => [Banner] })
  @IsOptionalNotNull()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Banner)
  banners?: Banner[];

  @ApiPropertyOptional({ type: () => SocialLinks })
  @IsOptionalNotNull()
  @ValidateNested()
  @Type(() => SocialLinks)
  socialLinks?: SocialLinks;

  // Substituem o objeto inteiro (como socialLinks): o admin sempre envia o
  // conjunto completo, sem as chaves vazias.
  @ApiPropertyOptional({ type: () => SiteContent })
  @IsOptionalNotNull()
  @ValidateNested()
  @Type(() => SiteContent)
  content?: SiteContent;

  @ApiPropertyOptional({ type: () => ContactInfo })
  @IsOptionalNotNull()
  @ValidateNested()
  @Type(() => ContactInfo)
  contactInfo?: ContactInfo;
}
