/**
 * Contratos da API — DTOs com `class-validator` + `class-transformer`.
 *
 * Este é o caminho nativo do Nest: as classes decoradas são validadas pelo
 * `ValidationPipe` global e introspectadas pelo `@nestjs/swagger`, que por sua
 * vez alimenta o `pnpm generate:api` (ADR-022). A classe é o tipo — não há
 * declaração separada de interface.
 *
 * Antes daqui viviam schemas Zod; a migração está registrada no ADR-022.
 * `config/env.validation.ts` segue em Zod de propósito: é validação de bootstrap
 * de processo, não DTO de rota, e não participa do Swagger.
 */

export * from './enums';
export * from './common';
export * from './dto/auth.dto';
export * from './dto/property.dto';
export * from './dto/lead.dto';
export * from './dto/branding.dto';
export * from './dto/misc.dto';
export * from './dto/privacy.dto';
export * from './responses';
