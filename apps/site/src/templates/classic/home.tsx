import Link from 'next/link';
import type { Property, SiteConfig } from '@/lib/types';
import { Container } from '@/components/ui';
import { LeadForm } from '@/components/lead-form';
import { contactOf, contentOf, telHref, whatsappHref } from '@/lib/contact';
import { locationsOf } from '@/lib/property';
import { Hero } from './hero';
import { PropertyCard } from './property-card';
import {
  ArrowRight,
  BadgeIcon,
  ClockIcon,
  MailIcon,
  PhoneIcon,
  PinIcon,
  WhatsAppButton,
} from './parts';

/** Duas linhas da grade de 3 colunas; o resto está em "Ver todos". */
const HOME_LIMIT = 6;
/** Atalhos por região: só vale a pena com alguma variedade. */
const MIN_LOCATIONS = 2;

/**
 * Home: busca → imóveis → contato. Nenhum texto de marketing é do template
 * (ADR-031): título e descrição de cada bloco vêm de `branding.content`; sem
 * eles, o bloco mostra só o rótulo de interface e os dados reais.
 */
export function Home({
  site,
  properties,
  total,
}: {
  site: SiteConfig;
  properties: Property[];
  total?: number;
}) {
  const content = contentOf(site);
  const contact = contactOf(site);
  const shown = properties.slice(0, HOME_LIMIT);
  const locations = locationsOf(properties).slice(0, 8);
  const count = total ?? properties.length;
  const cardContact = contact.whatsapp
    ? { whatsapp: contact.whatsapp, canonicalHost: site.tenant.canonicalHost }
    : undefined;

  return (
    <>
      <Hero site={site} properties={properties} />

      {shown.length > 0 && (
        <section id="imoveis" aria-labelledby="imoveis-titulo" className="py-14 sm:py-20">
          <Container>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div className="max-w-2xl">
                <h2 id="imoveis-titulo" className="font-heading text-title font-semibold">
                  {content.featuredTitle ?? 'Imóveis'}
                </h2>
                {content.featuredDescription ? (
                  <p className="mt-2 leading-relaxed text-fg-muted">
                    {content.featuredDescription}
                  </p>
                ) : (
                  <p className="mt-1 text-sm tabular-nums text-fg-muted">
                    {count} {count === 1 ? 'imóvel disponível' : 'imóveis disponíveis'}
                  </p>
                )}
              </div>
              <Link
                href="/imoveis"
                className="inline-flex h-11 items-center gap-2 rounded-brand border border-line px-4 text-sm font-semibold transition-colors hover:bg-surface-muted"
              >
                Ver todos
                <ArrowRight />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {shown.map((p, i) => (
                <PropertyCard key={p.id} property={p} priority={i < 3} contact={cardContact} />
              ))}
            </div>

            {locations.length >= MIN_LOCATIONS && (
              <nav aria-label="Imóveis por região" className="mt-10">
                <p className="text-sm font-semibold">Buscar por região</p>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {locations.map((l) => (
                    <li key={l}>
                      <Link
                        href={`/imoveis?city=${encodeURIComponent(l)}`}
                        className="inline-flex h-10 items-center rounded-full bg-surface px-4 text-sm text-fg transition-colors hover:bg-surface-muted"
                      >
                        {l}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            )}
          </Container>
        </section>
      )}

      <section
        id="contato"
        aria-labelledby="contato-titulo"
        className={`bg-surface py-14 sm:py-20 ${shown.length === 0 ? 'mt-14 sm:mt-20' : ''}`}
      >
        <Container>
          <div className="grid gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              <h2 id="contato-titulo" className="font-heading text-title font-semibold">
                {content.contactTitle ?? 'Contato'}
              </h2>
              {content.contactText && (
                <p className="mt-3 max-w-md whitespace-pre-line leading-relaxed text-fg-muted">
                  {content.contactText}
                </p>
              )}

              {contact.whatsapp && (
                <WhatsAppButton
                  href={whatsappHref(contact.whatsapp)}
                  size="lg"
                  className="mt-6 w-full sm:w-auto"
                >
                  Falar no WhatsApp
                </WhatsAppButton>
              )}

              <ContactList contact={contact} />
            </div>

            <div className="rounded-brand border border-line bg-bg p-5 sm:p-8 lg:col-span-7">
              <LeadForm tenantId={site.tenant.id} title="Envie uma mensagem" />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

/** Telefone, e-mail, endereço, horário e CRECI — cada linha só se cadastrada. */
export function ContactList({
  contact,
  className = 'mt-8',
}: {
  contact: ReturnType<typeof contactOf>;
  className?: string;
}) {
  const rows = [
    contact.phone && {
      key: 'phone',
      icon: PhoneIcon,
      content: (
        <a
          href={telHref(contact.phone)}
          className="font-medium tabular-nums text-fg hover:underline"
        >
          {contact.phone}
        </a>
      ),
    },
    contact.email && {
      key: 'email',
      icon: MailIcon,
      content: (
        <a
          href={`mailto:${contact.email}`}
          className="break-all font-medium text-fg hover:underline"
        >
          {contact.email}
        </a>
      ),
    },
    contact.address && {
      key: 'address',
      icon: PinIcon,
      content: <span className="whitespace-pre-line">{contact.address}</span>,
    },
    contact.hours && {
      key: 'hours',
      icon: ClockIcon,
      content: <span className="whitespace-pre-line">{contact.hours}</span>,
    },
    contact.creci && { key: 'creci', icon: BadgeIcon, content: <span>{contact.creci}</span> },
  ].filter(Boolean) as { key: string; icon: typeof PhoneIcon; content: JSX.Element }[];

  if (rows.length === 0) return null;

  return (
    <ul className={`space-y-4 text-[15px] text-fg-muted ${className}`}>
      {rows.map(({ key, icon: Icon, content }) => (
        <li key={key} className="flex items-start gap-3">
          <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-bg text-fg">
            <Icon />
          </span>
          <span className="pt-1.5">{content}</span>
        </li>
      ))}
    </ul>
  );
}
