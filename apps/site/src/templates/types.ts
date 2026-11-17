import type { ComponentType } from 'react';
import type { Paginated, Property, PropertyMedia, SiteConfig } from '@/lib/types';
import type { PublicFilters } from '@/lib/api';

/** WhatsApp do tenant + host canônico, para o card montar o link com a mensagem do imóvel. */
export interface CardContact {
  whatsapp: string;
  canonicalHost: string;
}

/**
 * Contrato de um template de vitrine.
 *
 * As páginas em `app/` cuidam de dados, SEO e composição; o template cuida da
 * aparência. Um template novo é uma pasta em `templates/` que exporta este
 * objeto e é registrada em `registry.ts` — nada mais precisa mudar.
 *
 * Todo texto de conteúdo vem do tenant (`branding.content` / `contactInfo`,
 * ADR-031). O template só escreve rótulos de interface.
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
  /** `total` = imóveis publicados (dado real, para o cabeçalho da grade). */
  Home: ComponentType<{ site: SiteConfig; properties: Property[]; total?: number }>;
  PropertyCard: ComponentType<{ property: Property; priority?: boolean; contact?: CardContact }>;
  /** Painel de filtros da listagem. `locations` = cidades/bairros dos imóveis carregados. */
  Filters: ComponentType<{ filters: PublicFilters; total?: number; locations?: string[] }>;
  /** Galeria da página de detalhe. */
  Gallery: ComponentType<{ media: PropertyMedia[]; title: string }>;
  /** Corpo da página de detalhe (a página cuida de dados, SEO e JSON-LD). */
  PropertyDetail: ComponentType<{ site: SiteConfig; property: Property }>;
  /** Paginação da listagem. */
  Pagination: ComponentType<{
    meta: Paginated<Property>['meta'];
    hrefFor: (page: number) => string;
  }>;
}
