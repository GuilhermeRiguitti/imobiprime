/**
 * Enums do domínio.
 *
 * Declarados como tupla `as const` + tipo derivado — e NÃO como `enum` do
 * TypeScript. O motivo é interop: os services passam literais direto para o
 * Prisma (`status: 'ACTIVE'`, `role: { in: ['ADMIN', 'MODERADOR'] }`), e um
 * `enum` do TS criaria um tipo nominal que recusaria essas strings. A tupla
 * serve aos três consumidores de uma vez: `@IsIn()` valida em runtime,
 * `@ApiProperty({ enum })` documenta no Swagger, e o tipo derivado continua
 * sendo a mesma union de strings de antes.
 */

export const ROLES = ['ADMIN', 'MODERADOR', 'EDITOR', 'MARKETING'] as const;
export type Role = (typeof ROLES)[number];

export const TENANT_STATUSES = ['PENDING', 'ACTIVE', 'PAST_DUE', 'CANCELED', 'SUSPENDED'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const DOMAIN_STATUSES = ['PENDING', 'VERIFYING', 'ACTIVE', 'ERROR'] as const;
export type DomainStatus = (typeof DOMAIN_STATUSES)[number];

export const PROPERTY_TYPES = ['HOUSE', 'APARTMENT', 'LAND', 'COMMERCIAL', 'RURAL'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const PROPERTY_PURPOSES = ['SALE', 'RENT', 'BOTH'] as const;
export type PropertyPurpose = (typeof PROPERTY_PURPOSES)[number];

export const PROPERTY_STATUSES = ['ACTIVE', 'INACTIVE', 'SOLD', 'RENTED'] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const LEAD_STATUSES = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const THEME_MODES = ['light', 'dark', 'auto'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const RADII = ['none', 'sm', 'md', 'lg', 'xl', 'full'] as const;
export type Radius = (typeof RADII)[number];

export const HEADER_STYLES = ['solid', 'transparent', 'minimal'] as const;
export type HeaderStyle = (typeof HEADER_STYLES)[number];

/** Direitos do titular (LGPD Art. 18) — ver docs/09 §5. */
export const PRIVACY_REQUEST_TYPES = [
  'ACCESS',
  'CORRECTION',
  'DELETION',
  'PORTABILITY',
  'CONSENT_REVOCATION',
] as const;
export type PrivacyRequestType = (typeof PRIVACY_REQUEST_TYPES)[number];

export const PRIVACY_REQUEST_STATUSES = [
  'PENDING_VERIFICATION',
  'OPEN',
  'COMPLETED',
  'REJECTED',
] as const;
export type PrivacyRequestStatus = (typeof PRIVACY_REQUEST_STATUSES)[number];

/** `@IsIn` e `@ApiProperty` pedem array mutável; as tuplas acima são readonly. */
export const asEnum = <T extends readonly string[]>(values: T): string[] => [...values];
