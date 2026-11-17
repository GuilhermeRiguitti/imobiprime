/** Rótulos e opções de imóvel, em um só lugar (antes duplicados entre páginas). */

export const PROPERTY_TYPES = [
  ['HOUSE', 'Casa'],
  ['APARTMENT', 'Apartamento'],
  ['LAND', 'Terreno'],
  ['COMMERCIAL', 'Comercial'],
  ['RURAL', 'Rural'],
] as const;

export const PURPOSES = [
  ['SALE', 'Comprar'],
  ['RENT', 'Alugar'],
] as const;

export const PURPOSE_LABEL: Record<string, string> = {
  SALE: 'Venda',
  RENT: 'Locação',
  BOTH: 'Venda/Locação',
};

export const TYPE_LABEL: Record<string, string> = Object.fromEntries(PROPERTY_TYPES);

export const BEDROOM_OPTIONS = [1, 2, 3, 4] as const;

/**
 * Bairros e cidades dos imóveis carregados, sem repetição (ignora caixa), mais
 * frequentes primeiro. Alimenta as sugestões da busca e os atalhos por região:
 * só aparece o que de fato tem imóvel cadastrado.
 */
export function locationsOf(
  properties: { address: { neighborhood?: unknown; city?: unknown } | null }[],
): string[] {
  const count = new Map<string, { label: string; n: number }>();
  for (const p of properties) {
    for (const v of [p.address?.neighborhood, p.address?.city]) {
      if (typeof v !== 'string' || !v.trim()) continue;
      const key = v.trim().toLowerCase();
      const cur = count.get(key);
      count.set(key, { label: cur?.label ?? v.trim(), n: (cur?.n ?? 0) + 1 });
    }
  }
  return [...count.values()].sort((a, b) => b.n - a.n).map((x) => x.label);
}

/** Monta o endereço legível a partir do JSON livre de `address`. */
export function formatLocation(
  address: {
    neighborhood?: unknown;
    city?: unknown;
    state?: unknown;
  } | null,
): string {
  return [address?.neighborhood, address?.city, address?.state]
    .filter((v): v is string => typeof v === 'string' && v.trim() !== '')
    .join(', ');
}
