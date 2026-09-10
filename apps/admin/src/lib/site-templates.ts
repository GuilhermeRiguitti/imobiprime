/**
 * Catálogo de templates da vitrine mostrado ao lojista.
 *
 * A fonte de verdade é `apps/site/src/templates/registry.ts`. Enquanto não
 * existir `packages/sdk` para compartilhar contratos entre os apps, esta lista
 * é espelhada — ao adicionar um template no site, acrescente-o aqui também.
 * Um nome desconhecido não quebra nada: o site cai no template padrão.
 */
export const SITE_TEMPLATES = [
  {
    name: 'classic',
    label: 'Clássico',
    description: 'Busca em destaque, grade de imóveis com foto grande e seção de contato.',
  },
] as const;

export const DEFAULT_SITE_TEMPLATE = 'classic';
