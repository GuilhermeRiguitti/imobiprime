import Link from 'next/link';
import type { SiteConfig } from '@/lib/types';
import { resolveTokens } from '@/lib/branding';

/**
 * Header da vitrine. O `headerStyle` do Branding define a presença:
 *   solid       → fundo próprio + divisória
 *   minimal     → fundo próprio, sem divisória
 *   transparent → sobrepõe o hero, com scrim para manter o texto legível
 */
export function SiteHeader({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const tokens = resolveTokens(branding ?? null);
  const style = (branding?.headerStyle ?? 'solid').toLowerCase();
  const transparent = style === 'transparent';

  // Sobre o scrim do modo transparente o texto é sempre claro; nos demais,
  // segue o contraste calculado para a cor de header do tenant.
  const logo =
    transparent || tokens.headerIsDark
      ? (branding?.logoDarkUrl ?? branding?.logoUrl)
      : (branding?.logoUrl ?? branding?.logoDarkUrl);

  const base = 'sticky top-0 z-20';
  const skin = transparent
    ? 'bg-gradient-to-b from-black/55 to-transparent text-white'
    : style === 'minimal'
      ? 'bg-header text-on-header'
      : 'bg-header text-on-header border-b border-header-line';

  return (
    <header className={`${base} ${skin}`}>
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-2" aria-label={tenant.name}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={tenant.name} className="h-9 w-auto" />
          ) : (
            <span className="font-heading text-lg font-bold">{tenant.name}</span>
          )}
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium">
          <Link href="/" className="transition hover:opacity-70">
            Início
          </Link>
          <Link href="/imoveis" className="transition hover:opacity-70">
            Imóveis
          </Link>
          <Link
            href="/#contato"
            className="rounded-brand bg-brand-button px-3 py-1.5 text-on-button transition hover:opacity-90"
          >
            Contato
          </Link>
        </nav>
      </div>
    </header>
  );
}
