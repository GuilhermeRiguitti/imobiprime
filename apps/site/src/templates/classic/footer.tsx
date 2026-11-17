import Link from 'next/link';
import type { SiteConfig } from '@/lib/types';
import { resolveTokens } from '@/lib/branding';
import { contactOf, contentOf, telHref, whatsappHref } from '@/lib/contact';
import { Container } from '@/components/ui';
import { BadgeIcon, ClockIcon, MailIcon, PhoneIcon, PinIcon, WhatsAppIcon } from './parts';

const heading = 'text-sm font-semibold text-on-footer';
const link = 'text-on-footer-muted transition-colors hover:text-on-footer';
const row = 'flex items-start gap-3 text-sm text-on-footer-muted';

/**
 * Rodapé = cartão de visita da imobiliária: quem é (logo, "sobre", CRECI),
 * onde fica, quando atende e como falar. Cada linha só existe se o dado foi
 * cadastrado; sem nada além do nome, o rodapé é só a marca + navegação + LGPD.
 */
export function SiteFooter({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const contact = contactOf(site);
  const { aboutText } = contentOf(site);
  const tokens = resolveTokens(branding ?? null);
  const logo = tokens.footerIsDark
    ? (branding?.logoDarkUrl ?? branding?.logoUrl)
    : (branding?.logoUrl ?? branding?.logoDarkUrl);

  const hasContact =
    !!contact.whatsapp ||
    !!contact.phone ||
    !!contact.email ||
    !!contact.address ||
    !!contact.hours;

  return (
    // A borda garante a separação mesmo quando a cor do footer colapsa na do
    // fundo — acontece no tema escuro, quando os dois escurecem para o mesmo tom.
    <footer className="border-t border-footer-line bg-footer text-on-footer">
      <Container>
        <div className="grid gap-10 py-12 sm:grid-cols-2 sm:py-14 lg:grid-cols-12">
          <div className="sm:col-span-2 lg:col-span-5">
            <Link
              href="/"
              className="inline-flex items-center"
              aria-label={`${tenant.name} — início`}
            >
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={logo}
                  alt={tenant.name}
                  className="h-10 w-auto max-w-[200px] object-contain"
                />
              ) : (
                <span className="font-heading text-xl font-semibold tracking-tight">
                  {tenant.name}
                </span>
              )}
            </Link>
            {aboutText && (
              <p className="mt-4 max-w-md whitespace-pre-line text-sm leading-relaxed text-on-footer-muted">
                {aboutText}
              </p>
            )}
            {contact.creci && (
              <p className={`${row} mt-4`}>
                <BadgeIcon className="mt-0.5 h-4 w-4 flex-none" />
                {contact.creci}
              </p>
            )}
            {contact.socials.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Redes sociais">
                {contact.socials.map((s) => (
                  <li key={s.key}>
                    <a
                      href={s.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-10 items-center rounded-full border border-footer-line px-4 text-sm text-on-footer-muted transition-colors hover:text-on-footer"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav aria-label="Imóveis" className="lg:col-span-3">
            <p className={heading}>Imóveis</p>
            <ul className="mt-4 space-y-3 text-sm">
              <li>
                <Link href="/imoveis?purpose=SALE" className={link}>
                  Comprar
                </Link>
              </li>
              <li>
                <Link href="/imoveis?purpose=RENT" className={link}>
                  Alugar
                </Link>
              </li>
              <li>
                <Link href="/imoveis" className={link}>
                  Todos os imóveis
                </Link>
              </li>
              <li>
                <Link href="/#contato" className={link}>
                  Contato
                </Link>
              </li>
            </ul>
          </nav>

          {hasContact && (
            <div className="lg:col-span-4">
              <p className={heading}>Atendimento</p>
              <ul className="mt-4 space-y-3">
                {contact.whatsapp && (
                  <li>
                    <a
                      href={whatsappHref(contact.whatsapp)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${row} ${link}`}
                    >
                      <WhatsAppIcon className="mt-0.5 h-4 w-4 flex-none" />
                      WhatsApp
                    </a>
                  </li>
                )}
                {contact.phone && (
                  <li>
                    <a href={telHref(contact.phone)} className={`${row} ${link} tabular-nums`}>
                      <PhoneIcon className="mt-0.5 h-4 w-4 flex-none" />
                      {contact.phone}
                    </a>
                  </li>
                )}
                {contact.email && (
                  <li>
                    <a href={`mailto:${contact.email}`} className={`${row} ${link} break-all`}>
                      <MailIcon className="mt-0.5 h-4 w-4 flex-none" />
                      {contact.email}
                    </a>
                  </li>
                )}
                {contact.address && (
                  <li className={row}>
                    <PinIcon className="mt-0.5 h-4 w-4 flex-none" />
                    <span className="whitespace-pre-line">{contact.address}</span>
                  </li>
                )}
                {contact.hours && (
                  <li className={row}>
                    <ClockIcon className="mt-0.5 h-4 w-4 flex-none" />
                    <span className="whitespace-pre-line">{contact.hours}</span>
                  </li>
                )}
              </ul>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 border-t border-footer-line py-6 text-xs text-on-footer-muted sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {new Date().getFullYear()} {tenant.name}
            {contact.creci && ` · ${contact.creci}`}
          </span>
          {/* Canal do titular (LGPD Art. 18): obrigatório em todo template. */}
          <Link href="/privacidade" className="underline transition-colors hover:text-on-footer">
            Seus dados (LGPD)
          </Link>
        </div>
      </Container>
    </footer>
  );
}
