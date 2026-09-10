import Link from 'next/link';
import type { PublicFilters } from '@/lib/api';
import { BEDROOM_OPTIONS, PROPERTY_TYPES, PURPOSES, TYPE_LABEL } from '@/lib/property';
import { Button, Field, fieldClass } from '@/components/ui';

const PURPOSE_FILTER_LABEL: Record<string, string> = Object.fromEntries(PURPOSES);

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

export function Filters({ filters, total }: { filters: PublicFilters; total?: number }) {
  const active = Object.entries(filters)
    .filter(([key, value]) => key !== 'page' && value !== undefined && value !== '')
    .map(([key, value]) => ({ key, label: chipLabel(key, value as string | number) }))
    .filter((c): c is { key: string; label: string } => c.label !== null);

  return (
    <div className="space-y-4">
      <form
        method="get"
        action="/imoveis"
        className="rounded-brand border border-line bg-surface p-4 shadow-card sm:p-5"
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <Field label="Busca" className="col-span-2 lg:col-span-2">
            <input
              type="text"
              name="q"
              defaultValue={filters.q ?? ''}
              placeholder="Bairro, condomínio, palavra-chave…"
              className={fieldClass}
            />
          </Field>
          <Field label="Finalidade">
            <select name="purpose" defaultValue={filters.purpose ?? ''} className={fieldClass}>
              <option value="">Todas</option>
              {PURPOSES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo">
            <select name="type" defaultValue={filters.type ?? ''} className={fieldClass}>
              <option value="">Todos</option>
              {PROPERTY_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Cidade">
            <input
              type="text"
              name="city"
              defaultValue={filters.city ?? ''}
              placeholder="Cidade"
              className={fieldClass}
            />
          </Field>
          <Field label="Quartos">
            <select
              name="minBedrooms"
              defaultValue={filters.minBedrooms ?? ''}
              className={fieldClass}
            >
              <option value="">Qualquer</option>
              {BEDROOM_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n}+
                </option>
              ))}
            </select>
          </Field>
          <Field label="Preço mín." className="lg:col-span-1">
            <input
              type="number"
              name="minPrice"
              min={0}
              step={10000}
              defaultValue={filters.minPrice ?? ''}
              placeholder="R$"
              className={fieldClass}
            />
          </Field>
          <Field label="Preço máx." className="lg:col-span-1">
            <input
              type="number"
              name="maxPrice"
              min={0}
              step={10000}
              defaultValue={filters.maxPrice ?? ''}
              placeholder="R$"
              className={fieldClass}
            />
          </Field>
          <div className="col-span-2 flex items-end gap-2 lg:col-span-4">
            <Button type="submit" className="flex-1 sm:flex-none">
              Aplicar filtros
            </Button>
            {active.length > 0 && (
              <Link
                href="/imoveis"
                className="rounded-brand px-3 py-2.5 text-sm font-medium text-fg-muted transition hover:text-fg"
              >
                Limpar tudo
              </Link>
            )}
          </div>
        </div>
      </form>

      {(active.length > 0 || total !== undefined) && (
        <div className="flex flex-wrap items-center gap-2">
          {total !== undefined && (
            <span className="text-sm text-fg-muted">
              {total === 0
                ? 'Nenhum imóvel'
                : total === 1
                  ? '1 imóvel encontrado'
                  : `${total} imóveis encontrados`}
            </span>
          )}
          {active.map(({ key, label }) => (
            <Link
              key={key}
              href={hrefWithout(filters, key)}
              className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-fg-muted transition hover:text-fg"
            >
              {label}
              <span aria-hidden="true">×</span>
              <span className="sr-only">Remover filtro</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
