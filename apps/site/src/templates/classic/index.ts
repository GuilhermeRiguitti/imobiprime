import type { Template } from '../types';
import { SiteHeader } from './header';
import { SiteFooter } from './footer';
import { Home } from './home';
import { PropertyCard } from './property-card';
import { Filters } from './filters';
import { Gallery } from './gallery';
import { PropertyDetail } from './property-detail';
import { Pagination } from './pagination';

/**
 * Template padrão (ver DESIGN.md): site de imobiliária direto ao ponto — busca
 * em destaque, cards com o que decide a visita e contato a um toque. Paleta e
 * textos 100% do tenant. É o default de quem acaba de contratar.
 */
export const classicTemplate: Template = {
  name: 'classic',
  label: 'Clássico',
  description:
    'Foto em destaque, busca logo no topo, cards com preço e características e contato rápido.',
  Header: SiteHeader,
  Footer: SiteFooter,
  Home,
  PropertyCard,
  Filters,
  Gallery,
  PropertyDetail,
  Pagination,
};
