import type { MetadataRoute } from 'next';
import { getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';

/** robots.txt dinâmico por tenant, apontando para o sitemap do host canônico. */
export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSite(getSiteHost());
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: site ? `https://${site.tenant.canonicalHost}/sitemap.xml` : undefined,
  };
}
