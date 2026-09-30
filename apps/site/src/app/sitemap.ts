import type { MetadataRoute } from 'next';
import { getSitemapData } from '@/lib/api';
import { getSiteHost } from '@/lib/host';

/**
 * Sitemap dinâmico por tenant (resolvido pelo hostname da requisição). As URLs
 * saem sempre no host canônico: um sitemap listando o subdomínio enquanto o
 * canonical aponta para o domínio próprio manda sinais contraditórios ao Google.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const data = await getSitemapData(getSiteHost());
  if (!data) return [];

  const base = `https://${data.tenant.canonicalHost}`;
  const now = new Date();

  return [
    { url: base, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/imoveis`, lastModified: now, changeFrequency: 'daily', priority: 0.9 },
    ...data.properties.map((p) => ({
      url: `${base}/imoveis/${p.id}`,
      lastModified: new Date(p.updatedAt),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    })),
  ];
}
