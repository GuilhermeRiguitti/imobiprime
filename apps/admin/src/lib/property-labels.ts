import type { PropertyPurpose, PropertyStatus, PropertyType } from '@/types';

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  HOUSE: 'Casa',
  APARTMENT: 'Apartamento',
  LAND: 'Terreno',
  COMMERCIAL: 'Comercial',
  RURAL: 'Rural',
};

export const PROPERTY_PURPOSE_LABELS: Record<PropertyPurpose, string> = {
  SALE: 'Venda',
  RENT: 'Aluguel',
  BOTH: 'Venda e aluguel',
};

export const PROPERTY_STATUS_LABELS: Record<PropertyStatus, string> = {
  ACTIVE: 'Ativo',
  INACTIVE: 'Inativo',
  SOLD: 'Vendido',
  RENTED: 'Alugado',
};

/** Classes Tailwind para o badge de status na listagem. */
export const PROPERTY_STATUS_BADGE: Record<PropertyStatus, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-700',
  INACTIVE: 'bg-slate-100 text-slate-600',
  SOLD: 'bg-blue-100 text-blue-700',
  RENTED: 'bg-violet-100 text-violet-700',
};

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

/** Formata o preço (Decimal vem como string no JSON). */
export function formatPrice(price: string | number | null | undefined): string {
  if (price === null || price === undefined || price === '') return '—';
  const n = typeof price === 'string' ? Number(price) : price;
  return Number.isFinite(n) ? currency.format(n) : '—';
}
