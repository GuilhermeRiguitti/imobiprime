import Link from 'next/link';
import Image from 'next/image';
import type { Property } from '@/lib/types';
import { formatPrice } from '@/lib/branding';
import { formatLocation, PURPOSE_LABEL, TYPE_LABEL } from '@/lib/property';
import { Badge } from '@/components/ui';

export function PropertyCard({
  property,
  priority = false,
}: {
  property: Property;
  priority?: boolean;
}) {
  const cover = property.media[0]?.url;
  const location = formatLocation(property.address);
  const specs = [
    property.bedrooms != null && `${property.bedrooms} quartos`,
    property.bathrooms != null && `${property.bathrooms} banh.`,
    property.areaM2 != null && `${property.areaM2} m²`,
  ].filter(Boolean) as string[];

  return (
    <Link
      href={`/imoveis/${property.id}`}
      className="group flex flex-col overflow-hidden rounded-brand border border-line bg-surface text-surface-fg shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-lift"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        {cover ? (
          <Image
            src={cover}
            alt={property.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition duration-300 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-fg-subtle">
            Sem foto
          </div>
        )}
        <div className="absolute left-3 top-3 flex gap-2">
          <Badge>{PURPOSE_LABEL[property.purpose] ?? property.purpose}</Badge>
          {TYPE_LABEL[property.type] && <Badge tone="overlay">{TYPE_LABEL[property.type]}</Badge>}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="font-heading text-lg font-bold leading-tight text-brand-ink">
          {formatPrice(property.price, property.purpose)}
        </p>
        <h3 className="line-clamp-2 font-medium leading-snug">{property.title}</h3>
        {location && <p className="line-clamp-1 text-sm text-fg-muted">{location}</p>}
        {specs.length > 0 && (
          <ul className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line pt-3 text-xs text-fg-muted">
            {specs.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        )}
      </div>
    </Link>
  );
}
