import type { Metadata } from 'next';
import type { SiteConfig, PageSeo } from './types';

/** Override de SEO cadastrado no admin (MarketingConfig.pages) para um path. */
export function findPageSeo(site: SiteConfig | null, path: string): PageSeo | null {
  return site?.marketing?.pages?.find((p) => p.path === path) ?? null;
}

/**
 * Combina defaults da página com o override de PageSeo do tenant.
 * O override sempre vence quando preenchido.
 */
export function buildMetadata(
  site: SiteConfig | null,
  path: string,
  defaults: { title?: string; description?: string; ogImage?: string | null },
): Metadata {
  const seo = findPageSeo(site, path);
  const title = seo?.title ?? defaults.title;
  const description = seo?.description ?? defaults.description;
  const ogImage = seo?.ogImage ?? defaults.ogImage ?? site?.branding?.ogImageUrl ?? null;

  return {
    // Relativo: o layout define metadataBase = host canônico do tenant, então
    // todo hostname (subdomínio, domínios secundários) aponta para o mesmo lugar.
    // Filtros e paginação de /imoveis canonizam para a listagem base de propósito.
    alternates: { canonical: path },
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    ...(seo?.robots ? { robots: seo.robots } : {}),
    openGraph: {
      ...(title ? { title } : {}),
      ...(description ? { description } : {}),
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}
