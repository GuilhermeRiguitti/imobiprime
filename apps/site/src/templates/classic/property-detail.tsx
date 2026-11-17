import Link from 'next/link';
import type { Property, SiteConfig } from '@/lib/types';
import { formatPrice } from '@/lib/branding';
import { contactOf, propertyWhatsappHref, telHref } from '@/lib/contact';
import { formatLocation, PURPOSE_LABEL, TYPE_LABEL } from '@/lib/property';
import { Container } from '@/components/ui';
import { LeadForm } from '@/components/lead-form';
import { Gallery } from './gallery';
import { ContactList } from './home';
import { ArrowLeft, PhoneIcon, PinIcon, specsOf, WhatsAppButton } from './parts';

/**
 * Detalhe do imóvel. Ordem da informação = ordem da decisão: fotos → preço e
 * onde fica → características → descrição; o contato acompanha a rolagem no
 * desktop (coluna fixa) e no celular (barra fixa no rodapé da tela).
 */
export function PropertyDetail({ site, property }: { site: SiteConfig; property: Property }) {
  const contact = contactOf(site);
  const location = formatLocation(property.address);
  const specs = specsOf(property);
  const type = TYPE_LABEL[property.type];
  const price = formatPrice(property.price, property.purpose);
  const wa = contact.whatsapp
    ? propertyWhatsappHref(contact.whatsapp, property, site.tenant.canonicalHost)
    : null;

  return (
    // Espaço extra no fim (só no celular) para a barra fixa não cobrir o rodapé.
    <Container className="pb-28 pt-6 sm:pt-8 lg:pb-16">
      <Link
        href="/imoveis"
        className="inline-flex h-10 items-center gap-2 text-sm font-medium text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft />
        Voltar para imóveis
      </Link>

      <div className="mt-3">
        <Gallery media={property.media} title={property.title} />
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-12">
        <div className="min-w-0">
          <p className="text-sm font-medium text-fg-muted">
            {[PURPOSE_LABEL[property.purpose] ?? property.purpose, type]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <h1 className="mt-1 font-heading text-title font-semibold">{property.title}</h1>
          {location && (
            <p className="mt-2 flex items-start gap-1.5 text-fg-muted">
              <PinIcon className="mt-1 h-4 w-4 flex-none" />
              {location}
            </p>
          )}
          <p className="mt-4 font-heading text-title font-semibold tabular-nums lg:hidden">
            {price}
          </p>

          {specs.length > 0 && (
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {specs.map(({ key, icon: Icon, value, label }) => (
                <li
                  key={key}
                  className="flex items-center gap-3 rounded-brand bg-surface px-4 py-3"
                >
                  <Icon className="h-5 w-5 flex-none text-fg-muted" />
                  <span>
                    <span className="block font-heading text-lg font-semibold tabular-nums leading-tight">
                      {value}
                    </span>
                    <span className="text-sm text-fg-muted">{label}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}

          {property.description && (
            <section className="mt-10" aria-labelledby="descricao">
              <h2 id="descricao" className="font-heading text-section font-semibold">
                Descrição
              </h2>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-fg-muted">
                {property.description}
              </p>
            </section>
          )}
        </div>

        <aside
          id="interesse"
          className="flex h-fit scroll-mt-24 flex-col gap-5 rounded-brand border border-line bg-surface p-5 sm:p-6 lg:sticky lg:top-24"
        >
          <div className="hidden lg:block">
            <p className="text-sm text-fg-muted">{PURPOSE_LABEL[property.purpose] ?? 'Valor'}</p>
            <p className="font-heading text-title font-semibold tabular-nums">{price}</p>
          </div>
          {wa && (
            <WhatsAppButton href={wa} size="lg" className="w-full">
              Falar no WhatsApp
            </WhatsAppButton>
          )}
          {contact.phone && (
            <a
              href={telHref(contact.phone)}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-brand border border-line bg-bg text-sm font-semibold tabular-nums transition-colors hover:bg-surface-muted"
            >
              <PhoneIcon />
              {contact.phone}
            </a>
          )}
          <div className={wa || contact.phone ? 'border-t border-line pt-5' : ''}>
            <LeadForm tenantId={site.tenant.id} propertyId={property.id} title="Tenho interesse" />
          </div>
          {(contact.creci || contact.address || contact.hours) && (
            <div className="border-t border-line pt-4 text-sm">
              <p className="font-semibold">{contact.name}</p>
              <ContactList
                contact={{ ...contact, phone: undefined, email: undefined }}
                className="mt-3"
              />
            </div>
          )}
        </aside>
      </div>

      {/* Barra de contato no celular: preço + ação sempre ao alcance do polegar. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg px-4 py-3 lg:hidden">
        <div className="mx-auto flex max-w-site items-center gap-3">
          <p className="min-w-0 flex-1 truncate font-heading text-lg font-semibold tabular-nums">
            {price}
          </p>
          {wa ? (
            <WhatsAppButton href={wa} size="md">
              WhatsApp
            </WhatsAppButton>
          ) : (
            <a
              href="#interesse"
              className="inline-flex h-11 items-center rounded-brand bg-brand-button px-5 text-sm font-semibold text-on-button"
            >
              Tenho interesse
            </a>
          )}
        </div>
      </div>
    </Container>
  );
}
