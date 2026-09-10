import type { components } from './api-schema';

/**
 * Tipos da vitrine — todos DERIVADOS do contrato que a API publica.
 *
 * Antes este arquivo era escrito à mão: um palpite sobre o formato das
 * respostas, que envelhecia calado sempre que a API mudava. Agora ele é só um
 * conjunto de apelidos sobre `api-schema.ts`, que sai do OpenAPI via
 * `pnpm generate:api` (ADR-020). Os nomes curtos ficam porque são o vocabulário
 * dos componentes — mudar a forma agora é impossível sem o contrato mudar junto.
 *
 * NÃO edite `api-schema.ts` à mão: o CI regenera e falha se divergir.
 */
type Schemas = components['schemas'];

export type TenantPublic = Schemas['TenantPublicResponse'];
export type Branding = Schemas['BrandingResponse'];
export type Banner = Schemas['BannerResponse'];
export type SocialLinks = Schemas['SocialLinksResponse'];
export type PageSeo = Schemas['PageSeoResponse'];
export type MarketingPublic = Schemas['MarketingPublicResponse'];
export type SiteConfig = Schemas['PublicSiteResponse'];

export type Address = Schemas['AddressResponse'];
export type PropertyMedia = Schemas['PropertyMediaResponse'];
export type Property = Schemas['PropertyResponse'];

export type SitemapData = Schemas['PublicSitemapResponse'];
export type PaginationMeta = Schemas['PaginationMeta'];

/**
 * A listagem pública vem como `{ tenant, data, meta }`. O genérico existe
 * porque os componentes falam em `Paginated<Property>`; hoje só há esse uso.
 */
export interface Paginated<T> {
  tenant: TenantPublic;
  data: T[];
  meta: PaginationMeta;
}
