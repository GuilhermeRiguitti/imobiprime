import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getProperty, getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { PURPOSE_LABEL } from '@/lib/property';
import { getTemplate } from '@/templates/registry';
import type { Property } from '@/lib/types';

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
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
    // Relativo: resolve contra o metadataBase do layout (host canônico).
    alternates: { canonical: `/imoveis/${property.id}` },
    openGraph: {
      title: property.title,
      description,
      type: 'website',
      ...(cover ? { images: [{ url: cover }] } : {}),
    },
  };
}

/** JSON-LD RealEstateListing para rich results (doc 11 §1). */
function jsonLd(property: Property, canonicalHost: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: property.title,
    url: `https://${canonicalHost}/imoveis/${property.id}`,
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
  const [result, site] = await Promise.all([getProperty(host, params.id), getSite(host)]);
  if (!result || !site) notFound();

  const { tenant, property } = result;
  const { PropertyDetail } = getTemplate(site.branding?.template);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(property, tenant.canonicalHost)) }}
      />
      <PropertyDetail site={site} property={property} />
    </>
  );
}
