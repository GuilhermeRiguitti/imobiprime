import { cache } from 'react';
import type { SiteConfig, Property, Paginated, SitemapData } from './types';

const API_URL = process.env.API_URL ?? 'http://localhost:3001/api/v1';

// ISR: páginas públicas revalidam a cada 60s; salvar branding/imóvel no admin
// dispara revalidação imediata via POST /api/revalidate (RevalidateService da API).
const REVALIDATE_SECONDS = 60;

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, {
      next: { revalidate: REVALIDATE_SECONDS },
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Config do site (tenant + branding + marketing). `cache` dedupe por request. */
export const getSite = cache((host: string) =>
  getJson<SiteConfig>(`/public/site?host=${encodeURIComponent(host)}`),
);

export interface PublicFilters {
  page?: number;
  limit?: number;
  purpose?: string;
  type?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  minBedrooms?: number;
  q?: string;
}

export function listProperties(host: string, params: PublicFilters = {}) {
  const qs = new URLSearchParams({ host });
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value));
  }
  return getJson<Paginated<Property>>(`/public/properties?${qs.toString()}`);
}

export function getProperty(host: string, id: string) {
  return getJson<{ tenant: SiteConfig['tenant']; property: Property }>(
    `/public/properties/${id}?host=${encodeURIComponent(host)}`,
  );
}

export function getSitemapData(host: string) {
  return getJson<SitemapData>(`/public/sitemap?host=${encodeURIComponent(host)}`);
}
