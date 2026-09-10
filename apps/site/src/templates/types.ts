import type { ComponentType } from 'react';
import type { Paginated, Property, PropertyMedia, SiteConfig } from '@/lib/types';
import type { PublicFilters } from '@/lib/api';

/**
 * Contrato de um template de vitrine.
 *
 * As páginas em `app/` cuidam de dados, SEO e composição; o template cuida da
 * aparência. Um template novo é uma pasta em `templates/` que exporta este
 * objeto e é registrada em `registry.ts` — nada mais precisa mudar.
 */
export interface Template {
  /** Identificador salvo no Branding do tenant. */
  name: string;
  /** Nome exibido ao lojista no admin. */
  label: string;
  /** Descrição curta para a tela de seleção. */
  description: string;

  Header: ComponentType<{ site: SiteConfig }>;
  Footer: ComponentType<{ site: SiteConfig }>;
  Home: ComponentType<{ site: SiteConfig; properties: Property[] }>;
  PropertyCard: ComponentType<{ property: Property; priority?: boolean }>;
  /** Painel de filtros da listagem. */
  Filters: ComponentType<{ filters: PublicFilters; total?: number }>;
  /** Galeria da página de detalhe. */
  Gallery: ComponentType<{ media: PropertyMedia[]; title: string }>;
  /** Paginação da listagem. */
  Pagination: ComponentType<{
    meta: Paginated<Property>['meta'];
    hrefFor: (page: number) => string;
  }>;
}
