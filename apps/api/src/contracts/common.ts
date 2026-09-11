import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsInt,
  Max,
  Min,
  ValidateIf,
  ValidationOptions,
  registerDecorator,
  type ValidationArguments,
} from 'class-validator';

/**
 * Equivalente exato do `.optional()` do Zod: pula a validação quando o campo é
 * `undefined`, mas NÃO quando é `null`.
 *
 * O `@IsOptional()` do class-validator ignora os dois, o que afrouxaria o
 * contrato — um `null` explícito passaria direto para o Prisma numa coluna
 * não-nulável. Onde o Zod dizia `.nullable().optional()`, aí sim usamos
 * `@IsOptional()`.
 */
export function IsOptionalNotNull(options?: ValidationOptions) {
  return ValidateIf((_object, value) => value !== undefined, options);
}

/**
 * NOTA sobre URLs (ADR-022): o `@IsUrl()` é mais estrito que o
 * `z.string().url()` anterior em dois sentidos opostos.
 *
 * Ele RECUSA `javascript:` e `data:`, que o `new URL()` do Zod aceitava — e
 * como logo e banner são interpolados no site do tenant, esse aperto é ganho
 * de segurança e fica.
 *
 * Ele também recusa host sem TLD (`http://localhost:9000/a.jpg`). Afrouxar com
 * `require_tld: false` foi testado e REJEITADO: faria `"nao-e-url"` passar como
 * URL válida, e esses campos são digitados à mão pelo lojista. Se um dia
 * aparecer storage local (MinIO) no fluxo, afrouxe só nos campos de mídia.
 */

/** Cor hexadecimal `#RRGGBB`, como o HexColor do contrato anterior. */
export const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Nome de fonte (Google Fonts). Restrito porque o valor é interpolado no CSS do
 * site do tenant — sem allowlist, um ADMIN poderia fechar a declaração e injetar
 * CSS arbitrário na própria vitrine. O site sanitiza de novo ao montar os
 * tokens (defesa em profundidade, ADR-020).
 */
export const FONT_FAMILY_REGEX = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,48}$/;

/** Template da vitrine — formato restrito, lista real no registry do site. */
export const TEMPLATE_REGEX = /^[a-z0-9][a-z0-9-]{0,30}$/;

/** Slugs que colidem com hosts da plataforma (doc 06 §3). */
export const RESERVED_SLUGS = [
  'app',
  'admin',
  'www',
  'api',
  'ssl',
  'mail',
  'ftp',
  'staging',
  'dev',
] as const;

const SLUG_REGEX = /^[a-z0-9-]+$/;

/**
 * Slug do tenant. Reúne as três regras que no Zod eram `.regex()` + dois
 * `.refine()` — formato, hífen nas pontas e lista reservada — num decorator só,
 * com mensagem específica por regra violada.
 */
export function IsTenantSlug(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isTenantSlug',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'string') return false;
          if (value.length < 3 || value.length > 63) return false;
          if (!SLUG_REGEX.test(value)) return false;
          if (value.startsWith('-') || value.endsWith('-')) return false;
          return !(RESERVED_SLUGS as readonly string[]).includes(value);
        },
        defaultMessage(args: ValidationArguments) {
          const value = args.value;
          if (typeof value !== 'string') return 'Slug obrigatório';
          if (value.length < 3) return 'Slug deve ter ao menos 3 caracteres';
          if (value.length > 63) return 'Slug deve ter no máximo 63 caracteres';
          if (!SLUG_REGEX.test(value)) {
            return 'Slug deve conter apenas letras minúsculas, números e hífens';
          }
          if (value.startsWith('-') || value.endsWith('-')) {
            return 'Slug não pode começar ou terminar com hífen';
          }
          return 'Este slug é reservado pela plataforma';
        },
      },
    });
  };
}

/** Objeto plano de strings — equivale ao `z.record(z.string())` das UTMs. */
export function IsStringRecord(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isStringRecord',
      target: object.constructor,
      propertyName,
      options,
      validator: {
        validate(value: unknown) {
          if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
          return Object.values(value as Record<string, unknown>).every(
            (v) => typeof v === 'string',
          );
        },
        defaultMessage: () => 'Deve ser um objeto de strings',
      },
    });
  };
}

/**
 * Query de paginação. O `@Type(() => Number)` é o que substitui o `z.coerce`:
 * query string chega como texto e o class-transformer converte antes da
 * validação — depende de `transform: true` no ValidationPipe global.
 */
export class PaginationQuery {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptionalNotNull()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit: number = 20;
}

/** Inteiro opcional vindo de query string (coerção + validação num decorator). */
export function IsOptionalInt(min = 0) {
  return applyDecorators(
    IsOptionalNotNull(),
    Type(() => Number),
    IsInt(),
    Min(min),
  );
}

export type PaginatedResponse<T> = {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};
