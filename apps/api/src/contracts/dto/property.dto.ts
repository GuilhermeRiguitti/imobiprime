import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsPositive,
  IsString,
  IsUrl,
  Length,
  MaxLength,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  PROPERTY_PURPOSES,
  PROPERTY_STATUSES,
  PROPERTY_TYPES,
  asEnum,
  type PropertyPurpose,
  type PropertyStatus,
  type PropertyType,
} from '../enums';
import { IsOptionalInt, IsOptionalNotNull } from '../common';

export class Address {
  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  zipCode?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  street?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  number?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  complement?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  neighborhood?: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  city!: string;

  @ApiProperty({ minLength: 2, maxLength: 2, example: 'MG' })
  @IsString()
  @Length(2, 2, { message: 'UF deve ter 2 caracteres' })
  state!: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsNumber()
  lat?: number;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsNumber()
  lng?: number;
}

export class CreatePropertyInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Título obrigatório' })
  title!: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  description?: string;

  @ApiProperty({ enum: asEnum(PROPERTY_TYPES) })
  @IsIn(asEnum(PROPERTY_TYPES))
  type!: PropertyType;

  @ApiProperty({ enum: asEnum(PROPERTY_PURPOSES) })
  @IsIn(asEnum(PROPERTY_PURPOSES))
  purpose!: PropertyPurpose;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsNumber()
  @IsPositive()
  price?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptionalNotNull()
  @IsInt()
  @Min(0)
  bedrooms?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptionalNotNull()
  @IsInt()
  @Min(0)
  bathrooms?: number;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsNumber()
  @IsPositive()
  areaM2?: number;

  @ApiPropertyOptional({ type: () => Address })
  @IsOptionalNotNull()
  @ValidateNested()
  // Sem o @Type() o @ValidateNested passa em silêncio e o objeto entra sem
  // validação — é a pegadinha clássica do class-validator.
  @Type(() => Address)
  address?: Address;
}

/**
 * `status` só faz sentido na atualização (criação nasce ACTIVE) — permite marcar
 * o imóvel como vendido/alugado/inativo sem mexer nos demais campos.
 * `PartialType` do @nestjs/swagger torna tudo opcional e ainda propaga a doc.
 */
// `skipNullProperties: false` é obrigatório: sem ele o PartialType aplica
// @IsOptional() nos campos herdados, que também ignora `null` — e um
// `{ title: null }` chegaria ao Prisma numa coluna não-nulável (500 em vez de
// 400). Com a opção, o helper usa ValidateIf e o comportamento volta a ser o
// do `.partial()` do Zod.
export class UpdatePropertyInput extends PartialType(CreatePropertyInput, {
  skipNullProperties: false,
}) {
  @ApiPropertyOptional({ enum: asEnum(PROPERTY_STATUSES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PROPERTY_STATUSES))
  status?: PropertyStatus;
}

export class PropertyFilters {
  @ApiPropertyOptional({ enum: asEnum(PROPERTY_TYPES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PROPERTY_TYPES))
  type?: PropertyType;

  @ApiPropertyOptional({ enum: asEnum(PROPERTY_PURPOSES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PROPERTY_PURPOSES))
  purpose?: PropertyPurpose;

  @ApiPropertyOptional({ enum: asEnum(PROPERTY_STATUSES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PROPERTY_STATUSES))
  status?: PropertyStatus;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  maxPrice?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptionalInt(0)
  minBedrooms?: number;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  city?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @IsString()
  state?: string;
}

// ─── Mídia ────────────────────────────────────────────────────────────────────

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export const IMAGE_CONTENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
];

export class CreateUploadUrlInput {
  @ApiProperty()
  @IsString()
  @IsNotEmpty({ message: 'Nome do arquivo obrigatório' })
  filename!: string;

  @ApiProperty({ enum: IMAGE_CONTENT_TYPES, example: 'image/jpeg' })
  @IsString()
  @IsIn(IMAGE_CONTENT_TYPES, {
    message: 'Tipo de imagem não suportado',
  })
  contentType!: string;

  /** Tamanho em bytes — assinado na presigned URL (Content-Length). */
  @ApiProperty({ maximum: MAX_UPLOAD_BYTES })
  @IsInt()
  @IsPositive()
  @Max(MAX_UPLOAD_BYTES, { message: 'Arquivo excede o limite de 10 MB' })
  size!: number;
}

export class AddMediaInput {
  @ApiProperty({ format: 'uri' })
  @IsUrl({}, { message: 'URL inválida' })
  url!: string;

  @ApiPropertyOptional({ maxLength: 180 })
  @IsOptionalNotNull()
  @IsString()
  @MaxLength(180)
  alt?: string;
}

export class ReorderMediaInput {
  /** IDs de PropertyMedia na nova ordem desejada. */
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMinSize(1, { message: 'Informe a nova ordem' })
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  ids!: string[];
}

/**
 * Filtros da vitrine pública (`GET /public/properties`). Separado de
 * `PropertyFilters` porque o público não filtra por `status` — só imóveis
 * ACTIVE são expostos — e porque aqui existe busca livre (`q`).
 */
export class PublicPropertyFiltersQuery {
  @ApiProperty({ description: 'Hostname do tenant, ou o slug em dev' })
  @IsString()
  @IsNotEmpty()
  host!: string;

  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptionalInt(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 48 })
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(48)
  limit?: number;

  @ApiPropertyOptional({ enum: asEnum(PROPERTY_PURPOSES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PROPERTY_PURPOSES))
  purpose?: PropertyPurpose;

  @ApiPropertyOptional({ enum: asEnum(PROPERTY_TYPES) })
  @IsOptionalNotNull()
  @IsIn(asEnum(PROPERTY_TYPES))
  type?: PropertyType;

  // A busca pública TRUNCA em vez de rejeitar: o controller antigo fazia
  // `.slice()`, e devolver 400 para quem colou um texto longo na caixa de
  // busca seria pior UX do que cortar.
  @ApiPropertyOptional({ maxLength: 80 })
  @IsOptionalNotNull()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.slice(0, 80) : value))
  city?: string;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  minPrice?: number;

  @ApiPropertyOptional()
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsNumber()
  @IsPositive()
  maxPrice?: number;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptionalInt(0)
  minBedrooms?: number;

  @ApiPropertyOptional({ maxLength: 120, description: 'Busca livre por título ou descrição' })
  @IsOptionalNotNull()
  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.slice(0, 120) : value))
  q?: string;
}

/** Query que só resolve o tenant (`/public/site`, `/public/sitemap`). */
export class HostQuery {
  @ApiProperty({ description: 'Hostname do tenant, ou o slug em dev' })
  @IsString()
  @IsNotEmpty()
  host!: string;
}
