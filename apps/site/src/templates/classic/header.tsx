import Link from 'next/link';
import type { SiteConfig } from '@/lib/types';
import { resolveTokens } from '@/lib/branding';
import { contactOf, telHref, whatsappHref } from '@/lib/contact';
import { Container } from '@/components/ui';
import { CloseIcon, MenuIcon, PhoneIcon, WhatsAppIcon } from './parts';

const NAV = [
  ['/imoveis', 'Imóveis'],
  ['/imoveis?purpose=SALE', 'Comprar'],
  ['/imoveis?purpose=RENT', 'Alugar'],
  ['/#contato', 'Contato'],
] as const;

/**
 * O `headerStyle` do Branding define a presença:
 *   solid       → fundo próprio + linha fina
 *   minimal     → fundo próprio, sem linha
 *   transparent → sobrepõe o hero, com scrim para o texto continuar legível
 *
 * O WhatsApp fica FORA do menu, inclusive no celular: é o contato mais usado
 * em imobiliária e não pode exigir dois toques. O menu mobile é `<details>` —
 * abre e fecha sem JavaScript, o que mantém o header como Server Component.
 */
export function SiteHeader({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const contact = contactOf(site);
  const tokens = resolveTokens(branding ?? null);
  const style = (branding?.headerStyle ?? 'solid').toLowerCase();
  const transparent = style === 'transparent';

  const logo =
    transparent || tokens.headerIsDark
      ? (branding?.logoDarkUrl ?? branding?.logoUrl)
      : (branding?.logoUrl ?? branding?.logoDarkUrl);

  const skin = transparent
    ? 'absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent text-white'
    : style === 'minimal'
      ? 'sticky top-0 bg-header text-on-header'
      : 'sticky top-0 bg-header text-on-header border-b border-header-line';

  return (
    <header className={`z-30 ${skin}`}>
      <Container>
        <div className="flex h-16 items-center justify-between gap-3 sm:h-[72px]">
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2"
            aria-label={`${tenant.name} — início`}
          >
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={tenant.name}
                className="h-9 w-auto max-w-[160px] object-contain sm:h-10 sm:max-w-[200px]"
              />
            ) : (
              <span className="truncate font-heading text-lg font-semibold tracking-tight">
                {tenant.name}
              </span>
            )}
          </Link>

          <nav
            aria-label="Principal"
            className="hidden items-center gap-1 text-sm font-medium lg:flex"
          >
            {NAV.map(([href, label]) => (
              <Link
                key={href}
                href={href}
                className="rounded-brand px-3 py-2 opacity-85 transition-opacity hover:opacity-100"
              >
                {label}
              </Link>
            ))}
          </nav>

          <div className="flex flex-none items-center gap-2">
            {contact.phone && (
              <a
                href={telHref(contact.phone)}
                className="hidden items-center gap-2 px-2 text-sm font-medium tabular-nums xl:inline-flex"
              >
                <PhoneIcon />
                {contact.phone}
              </a>
            )}
            {contact.whatsapp && (
              <a
                href={whatsappHref(contact.whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-brand bg-brand-button px-3 text-sm font-semibold text-on-button transition-opacity hover:opacity-90 sm:px-4"
              >
                <WhatsAppIcon />
                <span className="hidden sm:inline">WhatsApp</span>
                <span className="sr-only sm:hidden">Falar no WhatsApp</span>
              </a>
            )}

            <details className="group/menu relative lg:hidden">
              <summary
                className="flex h-10 w-10 cursor-pointer list-none items-center justify-center rounded-brand border border-current [&::-webkit-details-marker]:hidden"
                aria-label="Menu"
              >
                <span className="group-open/menu:hidden">
                  <MenuIcon />
                </span>
                <span className="hidden group-open/menu:block">
                  <CloseIcon />
                </span>
              </summary>
              <div className="absolute right-0 z-40 mt-2 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-brand border border-line bg-surface text-surface-fg shadow-lift">
                <ul className="py-1">
                  {NAV.map(([href, label]) => (
                    <li key={href}>
                      <Link
                        href={href}
                        className="flex min-h-12 items-center px-5 text-base font-medium transition-colors hover:bg-surface-muted"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
                {contact.phone && (
                  <a
                    href={telHref(contact.phone)}
                    className="flex min-h-12 items-center gap-3 border-t border-line px-5 text-base font-medium tabular-nums"
                  >
                    <PhoneIcon />
                    {contact.phone}
                  </a>
                )}
              </div>
            </details>
          </div>
        </div>
      </Container>
    </header>
  );
}
