import type { Metadata } from 'next';
import { getSite, listProperties, type PublicFilters } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { buildMetadata } from '@/lib/seo';
import { getTemplate } from '@/templates/registry';
import { Container, EmptyState, ButtonLink } from '@/components/ui';
import { contactOf } from '@/lib/contact';
import { locationsOf } from '@/lib/property';

type Search = Record<string, string | string[] | undefined>;

function str(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s?.trim() || undefined;
}

function num(v: string | string[] | undefined): number | undefined {
  const s = str(v);
  const n = s ? Number(s) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

function toFilters(searchParams: Search): PublicFilters {
  return {
    page: num(searchParams.page) || 1,
    purpose: str(searchParams.purpose),
    type: str(searchParams.type),
    city: str(searchParams.city),
    minPrice: num(searchParams.minPrice),
    maxPrice: num(searchParams.maxPrice),
    minBedrooms: num(searchParams.minBedrooms),
    q: str(searchParams.q),
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite(getSiteHost());
  return buildMetadata(site, '/imoveis', {
    title: 'Imóveis',
    description: `Busque imóveis para comprar ou alugar${site ? ` com ${site.tenant.name}` : ''}.`,
  });
}

export default async function PropertiesListPage({ searchParams }: { searchParams: Search }) {
  const host = getSiteHost();
  const filters = toFilters(searchParams);
  const [site, result] = await Promise.all([getSite(host), listProperties(host, filters)]);

  if (!site) return null; // o layout já mostra "site indisponível"

  const { Filters, PropertyCard, Pagination } = getTemplate(site.branding?.template);
  const items = result?.data ?? [];
  const meta = result?.meta;

  function pageHref(page: number): string {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== '' && key !== 'page') qs.set(key, String(value));
    }
    if (page > 1) qs.set('page', String(page));
    const s = qs.toString();
    return s ? `/imoveis?${s}` : '/imoveis';
  }

  const { whatsapp } = contactOf(site);
  const contact = whatsapp ? { whatsapp, canonicalHost: site.tenant.canonicalHost } : undefined;

  return (
    <Container className="py-8 sm:py-10">
      <h1 className="mb-5 font-heading text-title font-semibold">Imóveis</h1>

      <Filters filters={filters} total={meta?.total} locations={locationsOf(items)} />

      {items.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Nenhum imóvel encontrado"
            description="Tente ampliar a faixa de preço ou remover algum filtro."
            action={
              <ButtonLink href="/imoveis" variant="outline" size="sm">
                Limpar filtros
              </ButtonLink>
            }
          />
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
          {items.map((p, i) => (
            <PropertyCard key={p.id} property={p} priority={i < 3} contact={contact} />
          ))}
        </div>
      )}

      {meta && (
        <div className="mt-10">
          <Pagination meta={meta} hrefFor={pageHref} />
        </div>
      )}
    </Container>
  );
}
