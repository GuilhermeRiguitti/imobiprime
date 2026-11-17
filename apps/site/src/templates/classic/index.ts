import type { Template } from '../types';
import { SiteHeader } from './header';
import { SiteFooter } from './footer';
import { Home } from './home';
import { PropertyCard } from './property-card';
import { Filters } from './filters';
import { Gallery } from './gallery';
import { Pagination } from './pagination';

/**
 * Template padrão, linguagem editorial (ver DESIGN.md): foto em tela cheia,
 * grade de linhas finas e movimento lento. Paleta 100%
 * derivada do Branding do tenant. Serve tanto imobiliária de bairro quanto
 * alto padrão — por isso é o default de quem acaba de contratar.
 */
export const classicTemplate: Template = {
  name: 'classic',
  label: 'Clássico',
  description: 'Editorial: foto em tela cheia, busca em destaque, destaques em mosaico e contato.',
  Header: SiteHeader,
  Footer: SiteFooter,
  Home,
  PropertyCard,
  Filters,
  Gallery,
  Pagination,
};
