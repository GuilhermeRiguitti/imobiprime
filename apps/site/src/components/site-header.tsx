import Link from 'next/link';
import type { SiteConfig } from '@/lib/types';

export function SiteHeader({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const transparent = branding?.headerStyle === 'transparent';

  return (
    <header
      className={`sticky top-0 z-20 border-b border-black/5 ${
        transparent ? 'bg-transparent' : 'bg-[var(--brand-header)]'
      }`}
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          {branding?.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={branding.logoUrl} alt={tenant.name} className="h-9 w-auto" />
          ) : (
            <span className="text-lg font-bold">{tenant.name}</span>
          )}
        </Link>
        <nav className="flex items-center gap-4 text-sm font-medium">
          <Link href="/" className="hover:opacity-70">
            Início
          </Link>
          <Link href="/#imoveis" className="hover:opacity-70">
            Imóveis
          </Link>
          <Link
            href="/#contato"
            className="rounded-[var(--brand-radius)] bg-[var(--brand-button)] px-3 py-1.5 text-[var(--brand-button-text)]"
          >
            Contato
          </Link>
        </nav>
      </div>
    </header>
  );
}
