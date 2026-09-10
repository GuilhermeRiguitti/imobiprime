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
