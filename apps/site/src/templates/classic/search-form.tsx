import Link from 'next/link';
import type { ReactNode } from 'react';
import { PROPERTY_TYPES, PURPOSES } from '@/lib/property';
import { ArrowRight, ArrowUpRight, ChevronDown } from './parts';

/** Campo "nu": a célula é quem desenha o estado de foco, não o input. */
const bare =
  'w-full appearance-none bg-transparent text-[15px] font-medium text-fg outline-none placeholder:font-normal placeholder:text-fg-subtle [&::-webkit-inner-spin-button]:appearance-none [appearance:textfield]';

function Cell({ label, children, last = false }: { label: string; children: ReactNode; last?: boolean }) {
  return (
    <label
      className={`relative flex flex-col gap-1 px-5 py-3.5 transition-colors focus-within:bg-surface-muted ${
        last ? '' : 'border-b border-line lg:border-b-0 lg:border-r'
      }`}
    >
      <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-fg-subtle">
        {label}
      </span>
      {children}
    </label>
  );
}

/**
 * Busca principal da vitrine. Form GET puro: funciona sem JS, é indexável e o
 * resultado é uma URL compartilhável — que é o que um portal de imóveis precisa.
 * As abas de finalidade são radios com `peer`, sem JavaScript.
 */
export function SearchForm({
  defaults = {},
}: {
  defaults?: { purpose?: string; type?: string; city?: string; maxPrice?: number };
}) {
  const selected = defaults.purpose === 'RENT' ? 'RENT' : 'SALE';

  return (
    <form
      method="get"
      action="/imoveis"
      className="overflow-hidden rounded-brand border border-line bg-surface text-fg shadow-lift"
    >
      <div className="flex items-center justify-between gap-4 border-b border-line px-3 py-2.5">
        <div className="flex gap-1" role="radiogroup" aria-label="Finalidade">
          {PURPOSES.map(([value, label]) => {
            const id = `purpose-${value.toLowerCase()}`;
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
                  className="block cursor-pointer rounded-full px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-fg-muted transition-colors hover:text-fg peer-checked:bg-brand-button peer-checked:text-on-button peer-focus-visible:ring-2 peer-focus-visible:ring-focus"
                >
                  {label}
                </label>
              </div>
            );
          })}
        </div>
        <Link
          href="/imoveis"
          className="group hidden items-center gap-1.5 px-2 text-[11px] font-medium uppercase tracking-[0.18em] text-fg-muted transition-colors hover:text-fg sm:inline-flex"
        >
          Busca avançada
          <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 ease-expo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </Link>
      </div>

      <div className="grid lg:grid-cols-[1.5fr_1fr_1fr_auto]">
        <Cell label="Localização">
          <input
            type="text"
            name="city"
            defaultValue={defaults.city ?? ''}
            placeholder="Cidade ou bairro"
            className={bare}
          />
        </Cell>
        <Cell label="Tipo">
          <span className="relative block">
            <select name="type" defaultValue={defaults.type ?? ''} className={`${bare} pr-6`}>
              <option value="">Qualquer tipo</option>
              {PROPERTY_TYPES.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-0 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
          </span>
        </Cell>
        <Cell label="Preço até" last>
          <input
            type="number"
            name="maxPrice"
            min={0}
            step={10000}
            defaultValue={defaults.maxPrice ?? ''}
            placeholder="R$ sem limite"
            className={bare}
          />
        </Cell>
        <div className="border-t border-line p-2 lg:border-l lg:border-t-0">
          <button
            type="submit"
            className="group inline-flex h-full w-full items-center justify-center gap-3 rounded-brand bg-brand-button px-7 py-3.5 text-sm font-semibold text-on-button transition-opacity hover:opacity-90"
          >
            Buscar imóveis
            <ArrowRight className="h-4 w-4 transition-transform duration-500 ease-expo group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </form>
  );
}
