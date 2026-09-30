import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getProperty, getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { formatPrice } from '@/lib/branding';
import { formatLocation, PURPOSE_LABEL, TYPE_LABEL } from '@/lib/property';
import { LeadForm } from '@/components/lead-form';
import { Badge, Container } from '@/components/ui';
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
  const result = await getProperty(host, params.id);
  if (!result) notFound();

  const { tenant, property } = result;
  const site = await getSite(host);
  const { Gallery } = getTemplate(site?.branding?.template);

  const location = formatLocation(property.address);
  const whatsapp = site?.branding?.socialLinks?.whatsapp?.replace(/\D/g, '');
  const whatsappHref = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Olá! Tenho interesse no imóvel "${property.title}" (https://${tenant.canonicalHost}/imoveis/${property.id})`)}`
    : null;

  const specs = [
    property.bedrooms != null && { label: 'Quartos', value: String(property.bedrooms) },
    property.bathrooms != null && { label: 'Banheiros', value: String(property.bathrooms) },
    property.areaM2 != null && { label: 'Área', value: `${property.areaM2} m²` },
    TYPE_LABEL[property.type] && { label: 'Tipo', value: TYPE_LABEL[property.type] },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <Container className="py-8 sm:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(property, tenant.canonicalHost)) }}
      />

      <Link href="/imoveis" className="text-sm text-fg-muted transition hover:text-fg">
        ← Voltar para imóveis
      </Link>

      <div className="mt-4 grid gap-10 lg:grid-cols-[1fr_360px]">
        <div>
          <Gallery media={property.media} title={property.title} />

          <div className="mt-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge>{PURPOSE_LABEL[property.purpose] ?? property.purpose}</Badge>
              {TYPE_LABEL[property.type] && (
                <Badge tone="neutral">{TYPE_LABEL[property.type]}</Badge>
              )}
            </div>

            <h1 className="mt-3 font-heading text-title font-bold">{property.title}</h1>
            {location && <p className="mt-1 text-fg-muted">{location}</p>}
            <p className="mt-4 font-heading text-title font-bold text-brand-ink">
              {formatPrice(property.price, property.purpose)}
            </p>

            {specs.length > 0 && (
              <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-brand border border-line bg-line sm:grid-cols-4">
                {specs.map((s) => (
                  <div key={s.label} className="bg-surface px-4 py-3">
                    <dt className="text-xs uppercase tracking-wide text-fg-subtle">{s.label}</dt>
                    <dd className="mt-0.5 font-semibold">{s.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {property.description && (
              <div className="mt-8">
                <h2 className="font-heading text-section font-bold">Sobre o imóvel</h2>
                <p className="mt-3 whitespace-pre-line leading-relaxed text-fg-muted">
                  {property.description}
                </p>
              </div>
            )}
          </div>
        </div>

        <aside className="h-fit space-y-4 rounded-brand border border-line bg-surface p-6 shadow-card lg:sticky lg:top-24">
          {whatsappHref && (
            // Âncora própria, e não o <ButtonLink>: a cor é de marca de terceiro,
            // e passá-la por className perderia para o variante — no Tailwind
            // quem vence é a ordem no CSS gerado, não a ordem no atributo.
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center rounded-brand bg-[#25D366] px-4 py-2.5 text-sm font-semibold text-[#0b2e19] shadow-panel transition hover:opacity-90"
            >
              Chamar no WhatsApp
            </a>
          )}
          <LeadForm tenantId={tenant.id} propertyId={property.id} title="Tenho interesse" />
        </aside>
      </div>
    </Container>
  );
}
