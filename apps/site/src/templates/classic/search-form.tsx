import type { ReactNode } from 'react';
import { PROPERTY_TYPES, PURPOSES } from '@/lib/property';
import { ChevronDown, SearchIcon } from './parts';

/** Campo alto (48px): área de toque confortável no celular. */
const control =
  'h-12 w-full appearance-none rounded-brand border border-line bg-bg px-3.5 text-[15px] text-fg outline-none transition placeholder:text-fg-subtle focus:border-brand focus:ring-2 focus:ring-focus [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]';

function Cell({
  label,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={htmlFor} className="text-xs font-semibold text-fg-muted">
        {label}
      </label>
      {children}
    </div>
  );
}

/**
 * Busca principal da vitrine. Form GET puro: funciona sem JS, é indexável e o
 * resultado é uma URL compartilhável. Finalidade é um par de radios (segmented
 * control) estilizado com `peer`, também sem JavaScript.
 *
 * `locations` são bairros/cidades dos imóveis cadastrados — viram sugestões
 * nativas (`<datalist>`), nunca uma lista inventada.
 */
export function SearchForm({
  defaults = {},
  locations = [],
}: {
  defaults?: { purpose?: string; type?: string; city?: string; maxPrice?: number };
  locations?: string[];
}) {
  const uid = 'busca';
  const selected = defaults.purpose === 'RENT' ? 'RENT' : 'SALE';
  const listId = `${uid}-locations`;

  return (
    <form
      method="get"
      action="/imoveis"
      role="search"
      aria-label="Buscar imóveis"
      className="rounded-brand border border-line bg-surface p-3 text-fg shadow-lift sm:p-4"
    >
      <fieldset className="grid grid-cols-2 gap-1 rounded-brand bg-surface-muted p-1 sm:inline-grid sm:min-w-[260px]">
        <legend className="sr-only">Finalidade</legend>
        {PURPOSES.map(([value, label]) => {
          const id = `${uid}-purpose-${value.toLowerCase()}`;
          return (
            <div key={value} className="relative">
              <input
                type="radio"
                id={id}
                name="purpose"
                value={value}
                defaultChecked={selected === value}
                className="peer sr-only"
              />
              <label
                htmlFor={id}
                className="flex h-10 cursor-pointer items-center justify-center rounded-brand px-4 text-sm font-semibold text-fg-muted transition-colors hover:text-fg peer-checked:bg-bg peer-checked:text-fg peer-checked:shadow-panel peer-focus-visible:ring-2 peer-focus-visible:ring-focus"
              >
                {label}
              </label>
            </div>
          );
        })}
      </fieldset>

      <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-[1.6fr_1fr_1fr_auto] lg:items-end">
        <Cell label="Cidade ou bairro" htmlFor={`${uid}-city`} className="col-span-2 lg:col-span-1">
          <input
            id={`${uid}-city`}
            type="text"
            name="city"
            defaultValue={defaults.city ?? ''}
            placeholder="Digite a cidade ou o bairro"
            autoComplete="off"
            list={locations.length > 0 ? listId : undefined}
            className={control}
          />
          {locations.length > 0 && (
            <datalist id={listId}>
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          )}
        </Cell>
        <Cell label="Tipo" htmlFor={`${uid}-type`}>
          <span className="relative block">
            <select
              id={`${uid}-type`}
              name="type"
              defaultValue={defaults.type ?? ''}
              className={`${control} pr-9`}
            >
              <option value="">Todos</option>
              {PROPERTY_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
          </span>
        </Cell>
        <Cell label="Preço até (R$)" htmlFor={`${uid}-max`}>
          <input
            id={`${uid}-max`}
            type="number"
            inputMode="numeric"
            name="maxPrice"
            min={0}
            step={10000}
            defaultValue={defaults.maxPrice ?? ''}
            placeholder="Sem limite"
            className={control}
          />
        </Cell>
        <button
          type="submit"
          className="col-span-2 inline-flex h-12 items-center justify-center gap-2 rounded-brand bg-brand-button px-7 text-base font-semibold text-on-button transition-opacity hover:opacity-90 lg:col-span-1"
        >
          <SearchIcon className="h-5 w-5" />
          Buscar
        </button>
      </div>
    </form>
  );
}
