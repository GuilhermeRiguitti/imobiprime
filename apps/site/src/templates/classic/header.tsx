import Link from 'next/link';
import type { SiteConfig } from '@/lib/types';
import { resolveTokens } from '@/lib/branding';
import { Container } from '@/components/ui';
import { ArrowUpRight, CloseIcon, MenuIcon, pad } from './parts';

const NAV = [
  ['/', 'Início'],
  ['/imoveis', 'Imóveis'],
  ['/imoveis?purpose=SALE', 'Comprar'],
  ['/imoveis?purpose=RENT', 'Alugar'],
  ['/#contato', 'Contato'],
] as const;

/** Sublinhado que cresce da esquerda no hover. */
const navLink =
  'relative py-1 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-px after:origin-left after:scale-x-0 after:bg-current after:transition-transform after:duration-500 after:ease-expo hover:after:scale-x-100';

/**
 * O `headerStyle` do Branding define a presença:
 *   solid       → fundo próprio + linha fina
 *   minimal     → fundo próprio, sem linha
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
    ? 'absolute inset-x-0 top-0 bg-gradient-to-b from-black/50 to-transparent text-white'
    : style === 'minimal'
      ? 'sticky top-0 bg-header text-on-header'
      : 'sticky top-0 bg-header text-on-header border-b border-header-line';

  // Pílula que inverte no hover: sobre foto vira branca; sobre o header, vira a
  // cor do texto do header com o fundo do header como texto.
  const cta = transparent
    ? 'hover:bg-white hover:text-black'
    : 'hover:bg-on-header hover:text-header';

  const whatsapp = branding?.socialLinks?.whatsapp?.replace(/\D/g, '');

  return (
    <header className={`z-30 ${skin}`}>
      <Container>
        <div className="flex items-center justify-between gap-4 py-4">
          <Link href="/" className="flex items-center gap-2" aria-label={tenant.name}>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={logo}
                alt={tenant.name}
                className="h-9 w-auto max-w-[180px] object-contain"
              />
            ) : (
              <span className="font-heading text-lg font-semibold tracking-tight">
                {tenant.name}
              </span>
            )}
          </Link>

          <nav
            aria-label="Principal"
            className="hidden items-center gap-7 text-[11px] font-medium uppercase tracking-[0.2em] md:flex"
          >
            {NAV.map(([href, label]) => (
              <Link key={href} href={href} className={navLink}>
                {label}
              </Link>
            ))}
            {whatsapp && (
              <a
                href={`https://wa.me/${whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className={`group inline-flex items-center gap-2 rounded-full border border-current px-4 py-2 transition-colors duration-300 ${cta}`}
              >
                Falar agora
                <ArrowUpRight className="h-3.5 w-3.5 transition-transform duration-500 ease-expo group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </a>
            )}
          </nav>

          {/* Mobile: <details> evita client component só para abrir um menu */}
          <details className="group/menu relative md:hidden">
            <summary className="flex cursor-pointer list-none items-center gap-2 rounded-full border border-current px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.2em] [&::-webkit-details-marker]:hidden">
              <span className="group-open/menu:hidden">
                <MenuIcon className="h-4 w-4" />
              </span>
              <span className="hidden group-open/menu:block">
                <CloseIcon className="h-4 w-4" />
              </span>
              Menu
            </summary>
            <div className="absolute right-0 z-40 mt-3 w-64 overflow-hidden rounded-brand border border-line bg-surface text-surface-fg shadow-lift">
              <ul>
                {NAV.map(([href, label], i) => (
                  <li key={href} className="border-b border-line last:border-b-0">
                    <Link
                      href={href}
                      className="flex items-baseline gap-4 px-5 py-3.5 text-base font-medium tracking-tight transition-colors hover:bg-surface-muted"
                    >
                      <span className="text-[11px] tabular-nums text-fg-subtle">{pad(i + 1)}</span>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
              {whatsapp && (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between bg-brand-button px-5 py-3.5 text-sm font-semibold text-on-button"
                >
                  Falar no WhatsApp
                  <ArrowUpRight />
                </a>
              )}
            </div>
          </details>
        </div>
      </Container>
    </header>
  );
}
