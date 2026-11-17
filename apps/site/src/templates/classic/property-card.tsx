import Link from 'next/link';
import Image from 'next/image';
import type { Property } from '@/lib/types';
import { formatPrice } from '@/lib/branding';
import { propertyWhatsappHref } from '@/lib/contact';
import { formatLocation, PURPOSE_LABEL, TYPE_LABEL } from '@/lib/property';
import type { CardContact } from '../types';
import { PhotoBadge, PinIcon, specsOf, WhatsAppIcon } from './parts';

/**
 * Card de imóvel com o que decide a visita, legível sem hover: foto, preço,
 * bairro/cidade e características. O card inteiro é clicável (link "esticado"
 * a partir do título); o WhatsApp é um link irmão por cima dele — âncora dentro
 * de âncora não é HTML válido.
 */
export function PropertyCard({
  property,
  priority = false,
  contact,
}: {
  property: Property;
  priority?: boolean;
  contact?: CardContact;
}) {
  const cover = property.media[0]?.url;
  const location = formatLocation(property.address);
  const specs = specsOf(property);
  const href = `/imoveis/${property.id}`;
  const type = TYPE_LABEL[property.type];

  return (
    <article className="reveal group relative flex flex-col overflow-hidden rounded-brand border border-line bg-bg transition-shadow duration-300 hover:shadow-lift">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-muted">
        {cover ? (
          <Image
            src={cover}
            alt={property.media[0]?.alt ?? property.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            className="object-cover transition-transform duration-700 ease-expo group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-fg-subtle">
            Sem foto
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <PhotoBadge>{PURPOSE_LABEL[property.purpose] ?? property.purpose}</PhotoBadge>
          {type && <PhotoBadge>{type}</PhotoBadge>}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="font-heading text-xl font-semibold tabular-nums tracking-tight">
          {formatPrice(property.price, property.purpose)}
        </p>
        <h3 className="mt-1 line-clamp-2 text-[15px] font-medium leading-snug text-fg">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-brand focus-visible:after:ring-2 focus-visible:after:ring-focus"
          >
            {property.title}
          </Link>
        </h3>
        {location && (
          <p className="mt-2 flex items-start gap-1.5 text-sm text-fg-muted">
            <PinIcon className="mt-0.5 h-4 w-4 flex-none" />
            <span className="line-clamp-1">{location}</span>
          </p>
        )}

        {(specs.length > 0 || contact) && (
          <div className="mt-auto flex items-end justify-between gap-3 pt-4">
            {specs.length > 0 ? (
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-fg-muted">
                {specs.map(({ key, icon: Icon, value, label }) => (
                  <li key={key} className="inline-flex items-center gap-1.5">
                    <Icon className="h-4 w-4 flex-none" />
                    <span className="tabular-nums">
                      <span className="font-semibold text-fg">{value}</span> {label}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <span />
            )}
            {contact && (
              <a
                href={propertyWhatsappHref(contact.whatsapp, property, contact.canonicalHost)}
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-10 inline-flex h-10 w-10 flex-none items-center justify-center rounded-full border border-line text-fg transition-colors hover:bg-surface-muted"
              >
                <WhatsAppIcon />
                <span className="sr-only">Falar no WhatsApp sobre {property.title}</span>
              </a>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
