import type { MetadataRoute } from 'next';
import { getSiteHost } from '@/lib/host';

/** robots.txt dinâmico por tenant, apontando para o sitemap do hostname. */
export default function robots(): MetadataRoute.Robots {
  const host = getSiteHost();
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: host ? `https://${host}/sitemap.xml` : undefined,
  };
}
