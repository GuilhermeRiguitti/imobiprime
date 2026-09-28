import type { Template } from '../types';
import { SiteHeader } from './header';
import { SiteFooter } from './footer';
import { Home } from './home';
import { PropertyCard } from './property-card';
import { Filters } from './filters';
import { Gallery } from './gallery';
import { Pagination } from './pagination';

/**
 * Template padrão: busca em destaque, cards com foto grande e paleta 100%
 * derivada do Branding do tenant. Serve tanto imobiliária de bairro quanto
 * alto padrão — por isso é o default de quem acaba de contratar.
 */
export const classicTemplate: Template = {
  name: 'classic',
  label: 'Clássico',
  description: 'Busca em destaque, grade de imóveis com foto grande e seção de contato.',
  Header: SiteHeader,
  Footer: SiteFooter,
  Home,
  PropertyCard,
  Filters,
  Gallery,
  Pagination,
};
