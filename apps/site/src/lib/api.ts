import { cache } from 'react';
import type { SiteConfig, Property, Paginated } from './types';

const API_URL = process.env.API_URL ?? 'http://localhost:3001/api/v1';

async function getJson<T>(path: string): Promise<T | null> {
  try {
    const res = await fetch(`${API_URL}${path}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

/** Config do site (tenant + branding). `cache` dedupe entre layout e páginas. */
export const getSite = cache((host: string) =>
  getJson<SiteConfig>(`/public/site?host=${encodeURIComponent(host)}`),
);

export function listProperties(
  host: string,
  params: { page?: number; purpose?: string; type?: string } = {},
) {
  const qs = new URLSearchParams({ host });
  if (params.page) qs.set('page', String(params.page));
  if (params.purpose) qs.set('purpose', params.purpose);
  if (params.type) qs.set('type', params.type);
  return getJson<Paginated<Property>>(`/public/properties?${qs.toString()}`);
}

export function getProperty(host: string, id: string) {
  return getJson<{ tenant: SiteConfig['tenant']; property: Property }>(
    `/public/properties/${id}?host=${encodeURIComponent(host)}`,
  );
}
