import type { Metadata } from 'next';
import { getSite, listProperties } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { buildMetadata } from '@/lib/seo';
import { getTemplate } from '@/templates/registry';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite(getSiteHost());
  return buildMetadata(site, '/', {
    description: site
      ? site.branding?.content?.heroSubtitle?.trim() ||
        `Imóveis para compra e locação — ${site.tenant.name}`
      : undefined,
  });
}

export default async function HomePage() {
  const host = getSiteHost();
  const [site, properties] = await Promise.all([getSite(host), listProperties(host)]);

  if (!site) return null; // o layout já mostra "site indisponível"

  const { Home } = getTemplate(site.branding?.template);
  return <Home site={site} properties={properties?.data ?? []} total={properties?.meta.total} />;
}
