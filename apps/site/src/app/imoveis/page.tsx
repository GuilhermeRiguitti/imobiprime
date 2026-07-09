import type { Metadata } from 'next';
import Link from 'next/link';
import { getSite, listProperties, type PublicFilters } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { buildMetadata } from '@/lib/seo';
import { PropertyCard } from '@/components/property-card';

const TYPES = [
  ['HOUSE', 'Casa'],
  ['APARTMENT', 'Apartamento'],
  ['LAND', 'Terreno'],
  ['COMMERCIAL', 'Comercial'],
  ['RURAL', 'Rural'],
] as const;

const PURPOSES = [
  ['SALE', 'Comprar'],
  ['RENT', 'Alugar'],
] as const;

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

  if (!site) return null; // layout mostra "site indisponível"

  const items = result?.data ?? [];
  const meta = result?.meta;

  function pageHref(page: number): string {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && key !== 'page') qs.set(key, String(value));
    }
    if (page > 1) qs.set('page', String(page));
    const s = qs.toString();
    return s ? `/imoveis?${s}` : '/imoveis';
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <h1 className="text-2xl font-bold">Imóveis</h1>
      <p className="mt-1 text-sm text-black/50">
        {meta ? `${meta.total} imóvel(is) encontrado(s)` : 'Busque por tipo, cidade e preço.'}
      </p>

      {/* Filtros: form GET → SSR indexável, funciona sem JS */}
      <form
        method="get"
        action="/imoveis"
        className="mt-6 grid grid-cols-2 gap-3 rounded-[var(--brand-radius)] border border-black/5 bg-white p-4 shadow-sm sm:grid-cols-3 lg:grid-cols-7"
      >
        <label className="col-span-2 flex flex-col gap-1 text-xs font-medium text-black/60 sm:col-span-3 lg:col-span-2">
          Busca
          <input
            type="text"
            name="q"
            defaultValue={filters.q ?? ''}
            placeholder="Bairro, condomínio, palavra-chave…"
            className="rounded-[var(--brand-radius)] border border-black/10 px-3 py-2 text-sm font-normal text-black outline-none focus:border-[var(--brand-primary)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/60">
          Finalidade
          <select
            name="purpose"
            defaultValue={filters.purpose ?? ''}
            className="rounded-[var(--brand-radius)] border border-black/10 px-2 py-2 text-sm font-normal text-black outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="">Todas</option>
            {PURPOSES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/60">
          Tipo
          <select
            name="type"
            defaultValue={filters.type ?? ''}
            className="rounded-[var(--brand-radius)] border border-black/10 px-2 py-2 text-sm font-normal text-black outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="">Todos</option>
            {TYPES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/60">
          Cidade
          <input
            type="text"
            name="city"
            defaultValue={filters.city ?? ''}
            placeholder="Cidade"
            className="rounded-[var(--brand-radius)] border border-black/10 px-3 py-2 text-sm font-normal text-black outline-none focus:border-[var(--brand-primary)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/60">
          Preço até
          <input
            type="number"
            name="maxPrice"
            min={0}
            defaultValue={filters.maxPrice ?? ''}
            placeholder="R$"
            className="rounded-[var(--brand-radius)] border border-black/10 px-3 py-2 text-sm font-normal text-black outline-none focus:border-[var(--brand-primary)]"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium text-black/60">
          Quartos (mín.)
          <select
            name="minBedrooms"
            defaultValue={filters.minBedrooms ?? ''}
            className="rounded-[var(--brand-radius)] border border-black/10 px-2 py-2 text-sm font-normal text-black outline-none focus:border-[var(--brand-primary)]"
          >
            <option value="">Qualquer</option>
            {[1, 2, 3, 4].map((n) => (
              <option key={n} value={n}>
                {n}+
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end">
          <button
            type="submit"
            className="w-full rounded-[var(--brand-radius)] bg-[var(--brand-button)] px-4 py-2 text-sm font-semibold text-[var(--brand-button-text)] hover:opacity-90"
          >
            Buscar
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <div className="mt-10 rounded-[var(--brand-radius)] border border-dashed border-black/10 p-10 text-center text-black/50">
          <p>Nenhum imóvel encontrado com esses filtros.</p>
          <Link href="/imoveis" className="mt-2 inline-block text-sm underline">
            Limpar filtros
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <PropertyCard key={p.id} property={p} />
          ))}
        </div>
      )}

      {meta && meta.totalPages > 1 && (
        <nav aria-label="Paginação" className="mt-8 flex items-center justify-between text-sm">
          {meta.page > 1 ? (
            <Link href={pageHref(meta.page - 1)} className="underline hover:opacity-70">
              ← Anterior
            </Link>
          ) : (
            <span />
          )}
          <span className="text-black/50">
            Página {meta.page} de {meta.totalPages}
          </span>
          {meta.page < meta.totalPages ? (
            <Link href={pageHref(meta.page + 1)} className="underline hover:opacity-70">
              Próxima →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </div>
  );
}
