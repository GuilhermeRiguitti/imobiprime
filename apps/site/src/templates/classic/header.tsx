import Link from 'next/link';
import type { SiteConfig } from '@/lib/types';
import { resolveTokens } from '@/lib/branding';
import { Container, ButtonLink } from '@/components/ui';

const NAV = [
  ['/', 'Início'],
  ['/imoveis', 'Imóveis'],
  ['/#contato', 'Contato'],
] as const;

/**
 * O `headerStyle` do Branding define a presença:
 *   solid       → fundo próprio + divisória
 *   minimal     → fundo próprio, sem divisória
 *   transparent → sobrepõe o hero, com scrim para o texto continuar legível
 *
 * O menu mobile é `<details>` — abre e fecha sem JavaScript, o que mantém o
 * header inteiro como Server Component.
 */
export function SiteHeader({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const tokens = resolveTokens(branding ?? null);
  const style = (branding?.headerStyle ?? 'solid').toLowerCase();
  const transparent = style === 'transparent';

  const logo =
    transparent || tokens.headerIsDark
      ? (branding?.logoDarkUrl ?? branding?.logoUrl)
      : (branding?.logoUrl ?? branding?.logoDarkUrl);

  const skin = transparent
    ? 'absolute inset-x-0 top-0 bg-gradient-to-b from-black/55 to-transparent text-white'
    : style === 'minimal'
      ? 'sticky top-0 bg-header text-on-header'
      : 'sticky top-0 bg-header text-on-header border-b border-header-line shadow-panel';

  const whatsapp = branding?.socialLinks?.whatsapp?.replace(/\D/g, '');

  return (
    <header className={`z-30 ${skin}`}>
      <Container>
        <div className="flex items-center justify-between gap-4 py-3">
          <Link href="/" className="flex items-center gap-2" aria-label={tenant.name}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={tenant.name}
                className="h-9 w-auto max-w-[180px] object-contain"
              />
            ) : (
              <span className="font-heading text-lg font-bold">{tenant.name}</span>
            )}
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium sm:flex">
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className="transition hover:opacity-70">
                {label}
              </Link>
            ))}
            {whatsapp && (
              <ButtonLink href={`https://wa.me/${whatsapp}`} external size="sm">
                Falar agora
              </ButtonLink>
            )}
          </nav>

          {/* Mobile: <details> evita client component só para abrir um menu */}
          <details className="relative sm:hidden [&[open]>summary>span]:hidden [&[open]>summary>span+span]:block">
            <summary className="flex cursor-pointer list-none items-center rounded-brand p-2 [&::-webkit-details-marker]:hidden">
              <span aria-hidden="true">☰</span>
              <span className="hidden" aria-hidden="true">
                ✕
              </span>
              <span className="sr-only">Abrir menu</span>
            </summary>
            <div className="absolute right-0 z-40 mt-2 w-52 overflow-hidden rounded-brand border border-line bg-surface text-surface-fg shadow-lift">
              {NAV.map(([href, label]) => (
                <Link
                  key={href}
                  href={href}
                  className="block px-4 py-2.5 text-sm hover:bg-surface-muted"
                >
                  {label}
                </Link>
              ))}
              {whatsapp && (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block border-t border-line px-4 py-2.5 text-sm font-semibold text-brand-ink hover:bg-surface-muted"
                >
                  Falar no WhatsApp
                </a>
              )}
            </div>
          </details>
        </div>
      </Container>
    </header>
  );
}
