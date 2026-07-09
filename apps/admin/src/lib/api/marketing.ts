import { api } from '@/lib/api-client';
import type { MarketingConfig, PageSeo, UpsertPageSeoInput } from '@/types';

/** Marketing/SEO do tenant ativo. Edição exige ADMIN/MARKETING (API). */
export const marketingApi = {
  get: () => api.get<MarketingConfig>('/marketing'),
  update: (input: {
    ga4Id?: string | null;
    gtmId?: string | null;
    metaPixelId?: string | null;
    customHead?: string | null;
  }) => api.patch<MarketingConfig>('/marketing', input),
  upsertPageSeo: (input: UpsertPageSeoInput) => api.put<PageSeo>('/marketing/seo', input),
  deletePageSeo: (path: string) =>
    api.del<void>(`/marketing/seo?path=${encodeURIComponent(path)}`),
};
