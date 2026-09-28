import { PROPERTY_TYPES, PURPOSES } from '@/lib/property';
import { Button, fieldClass } from '@/components/ui';

/**
 * Busca principal da vitrine. Form GET puro: funciona sem JS, é indexável e o
 * resultado é uma URL compartilhável — que é o que um portal de imóveis precisa.
 * As abas de finalidade são radios com `peer`, sem JavaScript.
 */
export function SearchForm({
  defaults = {},
  compact = false,
}: {
  defaults?: { purpose?: string; type?: string; city?: string; maxPrice?: number };
  compact?: boolean;
}) {
  const selected = defaults.purpose === 'RENT' ? 'RENT' : 'SALE';

  return (
    <form
      method="get"
      action="/imoveis"
      className={`rounded-brand border border-line bg-surface p-4 shadow-card ${compact ? '' : 'sm:p-5'}`}
    >
      {/* Abas de finalidade */}
      <div className="mb-4 inline-flex rounded-brand bg-surface-muted p-1">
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
                className="block cursor-pointer rounded-brand px-5 py-1.5 text-sm font-semibold text-fg-muted transition peer-checked:bg-brand-button peer-checked:text-on-button peer-focus-visible:ring-2 peer-focus-visible:ring-focus"
              >
                {label}
              </label>
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
        <input
          type="text"
          name="city"
          defaultValue={defaults.city ?? ''}
          placeholder="Cidade ou bairro"
          aria-label="Cidade ou bairro"
          className={fieldClass}
        />
        <select
          name="type"
          defaultValue={defaults.type ?? ''}
          aria-label="Tipo de imóvel"
          className={fieldClass}
        >
          <option value="">Qualquer tipo</option>
          {PROPERTY_TYPES.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <input
          type="number"
          name="maxPrice"
          min={0}
          step={10000}
          defaultValue={defaults.maxPrice ?? ''}
          placeholder="Preço até (R$)"
          aria-label="Preço máximo"
          className={fieldClass}
        />
        <Button type="submit" size="md" className="sm:col-span-2 lg:col-span-1">
          Buscar imóveis
        </Button>
      </div>
    </form>
  );
}
