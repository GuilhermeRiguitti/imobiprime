import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProperty } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { formatPrice } from '@/lib/branding';
import { LeadForm } from '@/components/lead-form';
import type { PropertyMedia } from '@/lib/types';

const PURPOSE_LABEL: Record<string, string> = {
  SALE: 'Venda',
  RENT: 'Locação',
  BOTH: 'Venda/Locação',
};

export default async function PropertyPage({ params }: { params: { id: string } }) {
  const host = getSiteHost();
  const result = await getProperty(host, params.id);
  if (!result) notFound();

  const { tenant, property } = result;
  const address = property.address;
  const location = [address?.neighborhood, address?.city, address?.state].filter(Boolean).join(', ');

  return (
    <article className="mx-auto max-w-6xl px-4 py-8">
      <Link href="/" className="text-sm text-black/50 hover:text-black/80">
        ← Voltar
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div>
          <Gallery media={property.media} title={property.title} />

          <div className="mt-6 space-y-3">
            <span className="inline-block rounded-full bg-black/5 px-3 py-1 text-xs font-medium text-[var(--brand-accent)]">
              {PURPOSE_LABEL[property.purpose] ?? property.purpose}
            </span>
            <h1 className="text-2xl font-bold">{property.title}</h1>
            {location && <p className="text-black/60">{location}</p>}
            <p className="text-2xl font-bold text-[var(--brand-primary)]">
              {formatPrice(property.price, property.purpose)}
            </p>

            <div className="flex flex-wrap gap-4 border-y border-black/5 py-4 text-sm">
              {property.bedrooms != null && <Spec label="Quartos" value={property.bedrooms} />}
              {property.bathrooms != null && <Spec label="Banheiros" value={property.bathrooms} />}
              {property.areaM2 != null && <Spec label="Área" value={`${property.areaM2} m²`} />}
            </div>

            {property.description && (
              <div className="prose prose-sm max-w-none whitespace-pre-line pt-2 text-black/80">
                {property.description}
              </div>
            )}
          </div>
        </div>

        <aside className="h-fit rounded-[var(--brand-radius)] border border-black/5 bg-white p-6 shadow-sm lg:sticky lg:top-24">
          <LeadForm tenantId={tenant.id} propertyId={property.id} title="Tenho interesse" />
        </aside>
      </div>
    </article>
  );
}

function Gallery({ media, title }: { media: PropertyMedia[]; title: string }) {
  if (media.length === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-[var(--brand-radius)] bg-black/5 text-black/30">
        Sem fotos
      </div>
    );
  }
  const [cover, ...rest] = media;
  return (
    <div className="space-y-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={cover.url}
        alt={cover.alt ?? title}
        className="aspect-[16/10] w-full rounded-[var(--brand-radius)] object-cover"
      />
      {rest.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {rest.slice(0, 8).map((m) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={m.id}
              src={m.url}
              alt={m.alt ?? title}
              className="aspect-square w-full rounded-[var(--brand-radius)] object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}

function Spec({ label, value }: { label: string; value: string | number }) {
  return (
    <div>
      <p className="text-black/40">{label}</p>
      <p className="font-semibold">{value}</p>
    </div>
  );
}
