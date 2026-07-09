import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { getProperty, getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { formatPrice } from '@/lib/branding';
import { LeadForm } from '@/components/lead-form';
import type { Property, PropertyMedia } from '@/lib/types';

const PURPOSE_LABEL: Record<string, string> = {
  SALE: 'Venda',
  RENT: 'Locação',
  BOTH: 'Venda/Locação',
};

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  const result = await getProperty(getSiteHost(), params.id);
  if (!result) return {};

  const { property } = result;
  const description =
    property.description?.slice(0, 160) ??
    `${PURPOSE_LABEL[property.purpose] ?? ''} — ${property.title}`.trim();
  const cover = property.media[0]?.url;

  return {
    title: property.title,
    description,
    openGraph: {
      title: property.title,
      description,
      type: 'website',
      ...(cover ? { images: [{ url: cover }] } : {}),
    },
  };
}

/** JSON-LD RealEstateListing para rich results (doc 11 §1). */
function jsonLd(property: Property, host: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.title,
    url: `https://${host}/imoveis/${property.id}`,
    ...(property.description ? { description: property.description } : {}),
    ...(property.media[0] ? { image: property.media.map((m) => m.url) } : {}),
    ...(property.price
      ? {
          offers: {
            '@type': 'Offer',
            price: Number(property.price),
            priceCurrency: 'BRL',
            availability: 'https://schema.org/InStock',
          },
        }
      : {}),
    ...(property.address?.city
      ? {
          address: {
            '@type': 'PostalAddress',
            addressLocality: property.address.city,
            ...(property.address.state ? { addressRegion: property.address.state } : {}),
            ...(property.address.neighborhood
              ? { streetAddress: String(property.address.neighborhood) }
              : {}),
            addressCountry: 'BR',
          },
        }
      : {}),
  };
}

export default async function PropertyPage({ params }: { params: { id: string } }) {
  const host = getSiteHost();
  const result = await getProperty(host, params.id);
  if (!result) notFound();

  const { tenant, property } = result;
  const site = await getSite(host);
  const address = property.address;
  const location = [address?.neighborhood, address?.city, address?.state].filter(Boolean).join(', ');

  const whatsapp = site?.branding?.socialLinks?.whatsapp?.replace(/\D/g, '');
  const whatsappHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Olá! Tenho interesse no imóvel "${property.title}" (https://${host}/imoveis/${property.id})`)}`
    : null;

  return (
    <article className="mx-auto max-w-6xl px-4 py-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(property, host)) }}
      />
      <Link href="/imoveis" className="text-sm text-black/50 hover:text-black/80">
        ← Voltar para imóveis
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

        <aside className="h-fit space-y-3 rounded-[var(--brand-radius)] border border-black/5 bg-white p-6 shadow-sm lg:sticky lg:top-24">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="block w-full rounded-[var(--brand-radius)] bg-[#25D366] px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:opacity-90"
            >
              Chamar no WhatsApp
            </a>
          )}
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
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--brand-radius)]">
        <Image
          src={cover.url}
          alt={cover.alt ?? title}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 60vw"
          className="object-cover"
        />
      </div>
      {rest.length > 0 && (
        <div className="grid grid-cols-4 gap-2">
          {rest.slice(0, 8).map((m) => (
            <div
              key={m.id}
              className="relative aspect-square w-full overflow-hidden rounded-[var(--brand-radius)]"
            >
              <Image
                src={m.url}
                alt={m.alt ?? title}
                fill
                sizes="(max-width: 1024px) 25vw, 15vw"
                className="object-cover"
              />
            </div>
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
