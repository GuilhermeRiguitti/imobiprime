import Link from 'next/link';
import Image from 'next/image';
import type { Property } from '@/lib/types';
import { formatPrice } from '@/lib/branding';

const PURPOSE_LABEL: Record<string, string> = {
  SALE: 'Venda',
  RENT: 'Locação',
  BOTH: 'Venda/Locação',
};

export function PropertyCard({ property }: { property: Property }) {
  const cover = property.media[0]?.url;
  const city = property.address?.city;
  const state = property.address?.state;

  return (
    <Link
      href={`/imoveis/${property.id}`}
      className="group block overflow-hidden rounded-[var(--brand-radius)] border border-black/5 bg-white shadow-sm transition hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/5">
        {cover ? (
          <Image
            src={cover}
            alt={property.title}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-black/30">
            Sem foto
          </div>
        )}
      </div>
      <div className="space-y-1 p-4">
        <span className="inline-block rounded-full bg-black/5 px-2 py-0.5 text-xs font-medium text-[var(--brand-accent)]">
          {PURPOSE_LABEL[property.purpose] ?? property.purpose}
        </span>
        <h3 className="line-clamp-1 font-semibold">{property.title}</h3>
        {(city || state) && (
          <p className="text-sm text-black/50">{[city, state].filter(Boolean).join(' · ')}</p>
        )}
        <div className="flex items-center gap-3 pt-1 text-xs text-black/60">
          {property.bedrooms != null && <span>{property.bedrooms} quartos</span>}
          {property.bathrooms != null && <span>{property.bathrooms} banh.</span>}
          {property.areaM2 != null && <span>{property.areaM2} m²</span>}
        </div>
        <p className="pt-1 text-lg font-bold text-[var(--brand-primary)]">
          {formatPrice(property.price, property.purpose)}
        </p>
      </div>
    </Link>
  );
}
