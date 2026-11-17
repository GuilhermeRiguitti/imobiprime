import Link from 'next/link';
import type { PublicFilters } from '@/lib/api';
import { BEDROOM_OPTIONS, PROPERTY_TYPES, PURPOSES, TYPE_LABEL } from '@/lib/property';
import { Field, fieldClass } from '@/components/ui';
import { CloseIcon, SearchIcon } from './parts';

const PURPOSE_FILTER_LABEL: Record<string, string> = Object.fromEntries(PURPOSES);

/** Campo com altura de toque (44px+). */
const field = `${fieldClass} h-11`;

/** Rótulo legível de cada filtro ativo, para os chips. */
function chipLabel(key: string, value: string | number): string | null {
  switch (key) {
    case 'q':
      return `"${value}"`;
    case 'purpose':
      return PURPOSE_FILTER_LABEL[String(value)] ?? String(value);
    case 'type':
      return TYPE_LABEL[String(value)] ?? String(value);
    case 'city':
      return String(value);
    case 'minPrice':
      return `A partir de R$ ${Number(value).toLocaleString('pt-BR')}`;
    case 'maxPrice':
      return `Até R$ ${Number(value).toLocaleString('pt-BR')}`;
    case 'minBedrooms':
      return `${value}+ quartos`;
    default:
      return null;
  }
}

function hrefWithout(filters: PublicFilters, omit: string): string {
  const qs = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'page' || key === omit) continue;
    if (value !== undefined && value !== null && value !== '') qs.set(key, String(value));
  }
  const s = qs.toString();
  return s ? `/imoveis?${s}` : '/imoveis';
}

/**
 * Filtros da listagem: form GET (funciona sem JS) + chips removíveis dos
 * filtros ativos. No celular, os campos vão em duas colunas para a grade de
 * imóveis aparecer logo.
 */
export function Filters({
  filters,
  total,
  locations = [],
}: {
  filters: PublicFilters;
  total?: number;
  locations?: string[];
}) {
  const active = Object.entries(filters)
    .filter(([key, value]) => key !== 'page' && value !== undefined && value !== '')
    .map(([key, value]) => ({ key, label: chipLabel(key, value as string | number) }))
    .filter((c): c is { key: string; label: string } => c.label !== null);

  return (
    <div className="space-y-4">
      <form
        method="get"
        action="/imoveis"
        role="search"
        aria-label="Filtrar imóveis"
        className="rounded-brand border border-line bg-surface p-4 sm:p-5"
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Field label="Cidade ou bairro" className="col-span-2">
            <input
              type="text"
              name="city"
              defaultValue={filters.city ?? ''}
              placeholder="Digite a cidade ou o bairro"
              autoComplete="off"
              list={locations.length > 0 ? 'filtro-locations' : undefined}
              className={field}
            />
            {locations.length > 0 && (
              <datalist id="filtro-locations">
                {locations.map((l) => (
                  <option key={l} value={l} />
                ))}
              </datalist>
            )}
          </Field>
          <Field label="Finalidade">
            <select name="purpose" defaultValue={filters.purpose ?? ''} className={field}>
              <option value="">Todas</option>
              {PURPOSES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo">
            <select name="type" defaultValue={filters.type ?? ''} className={field}>
              <option value="">Todos</option>
              {PROPERTY_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Preço mín. (R$)">
            <input
              type="number"
              inputMode="numeric"
              name="minPrice"
              min={0}
              step={10000}
              defaultValue={filters.minPrice ?? ''}
              placeholder="Sem mínimo"
              className={field}
            />
          </Field>
          <Field label="Preço máx. (R$)">
            <input
              type="number"
              inputMode="numeric"
              name="maxPrice"
              min={0}
              step={10000}
              defaultValue={filters.maxPrice ?? ''}
              placeholder="Sem limite"
              className={field}
            />
          </Field>
          <Field label="Quartos">
            <select name="minBedrooms" defaultValue={filters.minBedrooms ?? ''} className={field}>
              <option value="">Qualquer</option>
              {BEDROOM_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}+
                </option>
              ))}
            </select>
          </Field>
          <Field label="Palavra-chave">
            <input
              type="text"
              name="q"
              defaultValue={filters.q ?? ''}
              placeholder="Ex.: piscina"
              className={field}
            />
          </Field>
          <div className="col-span-2 flex items-end gap-2 lg:col-span-4 lg:justify-end">
            {active.length > 0 && (
              <Link
                href="/imoveis"
                className="inline-flex h-11 items-center rounded-brand px-4 text-sm font-medium text-fg-muted transition-colors hover:text-fg"
              >
                Limpar
              </Link>
            )}
            <button
              type="submit"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-brand bg-brand-button px-6 text-sm font-semibold text-on-button transition-opacity hover:opacity-90 sm:flex-none"
            >
              <SearchIcon />
              Filtrar
            </button>
          </div>
        </div>
      </form>

      {(active.length > 0 || total !== undefined) && (
        <div className="flex flex-wrap items-center gap-2">
          {total !== undefined && (
            <p className="mr-2 text-sm text-fg-muted" role="status">
              {total === 0 ? (
                'Nenhum imóvel encontrado'
              ) : (
                <>
                  <span className="font-semibold tabular-nums text-fg">{total}</span>{' '}
                  {total === 1 ? 'imóvel encontrado' : 'imóveis encontrados'}
                </>
              )}
            </p>
          )}
          {active.map(({ key, label }) => (
            <Link
              key={key}
              href={hrefWithout(filters, key)}
              className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-bg px-3 text-sm text-fg transition-colors hover:bg-surface-muted"
            >
              {label}
              <CloseIcon className="h-3.5 w-3.5" />
              <span className="sr-only">Remover filtro</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
