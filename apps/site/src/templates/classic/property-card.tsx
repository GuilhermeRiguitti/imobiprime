import Link from 'next/link';
import Image from 'next/image';
import type { Property } from '@/lib/types';
import { formatPrice } from '@/lib/branding';
import { formatLocation, PURPOSE_LABEL, TYPE_LABEL } from '@/lib/property';
import { ArrowUpRight, GlassBadge } from './parts';

export function specsOf(property: Property): string[] {
  return [
    // Zero não é informação: "0 quartos" numa sala comercial só polui o card.
    !!property.bedrooms && `${property.bedrooms} ${property.bedrooms === 1 ? 'quarto' : 'quartos'}`,
    !!property.bathrooms && `${property.bathrooms} banh.`,
    !!property.areaM2 && `${property.areaM2} m²`,
  ].filter(Boolean) as string[];
}

/**
 * Card editorial: a foto é o card. Sem caixa nem sombra — a informação fica
 * abaixo, separada por uma linha fina, e o hover é movimento lento (zoom da
 * foto + seta), não elevação.
 */
export function PropertyCard({
  property,
  priority = false,
}: {
  property: Property;
  priority?: boolean;
}) {
  const cover = property.media[0]?.url;
  const location = formatLocation(property.address);
  const specs = specsOf(property);

  return (
    <Link href={`/imoveis/${property.id}`} className="reveal group flex flex-col text-fg">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-brand bg-surface-muted">
        {cover ? (
          <Image
            src={cover}
            alt={property.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 ease-expo group-hover:scale-[1.05]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[11px] uppercase tracking-[0.2em] text-fg-subtle">
            Sem foto
          </div>
        )}
        <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
          <div className="flex flex-wrap gap-1.5">
            <GlassBadge>{PURPOSE_LABEL[property.purpose] ?? property.purpose}</GlassBadge>
            {TYPE_LABEL[property.type] && <GlassBadge>{TYPE_LABEL[property.type]}</GlassBadge>}
          </div>
          <span className="flex h-9 w-9 flex-none translate-y-1 items-center justify-center rounded-full bg-white text-black opacity-0 transition duration-500 ease-expo group-hover:translate-y-0 group-hover:opacity-100">
            <ArrowUpRight />
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-4">
        {location && (
          <p className="line-clamp-1 text-[11px] font-medium uppercase tracking-[0.18em] text-fg-subtle">
            {location}
          </p>
        )}
        <h3 className="mb-3 mt-1.5 line-clamp-2 font-heading text-lg font-medium leading-snug tracking-tight">
          {property.title}
        </h3>
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-line pt-3">
          <p className="font-heading text-lg font-semibold tabular-nums tracking-tight">
            {formatPrice(property.price, property.purpose)}
          </p>
          {specs.length > 0 && (
            <p className="text-xs tabular-nums text-fg-muted">{specs.join(' · ')}</p>
          )}
        </div>
      </div>
    </Link>
  );
}
