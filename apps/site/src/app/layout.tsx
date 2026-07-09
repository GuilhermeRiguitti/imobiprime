import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { brandingToCssVars, googleFontsHref } from '@/lib/branding';
import { SiteHeader } from '@/components/site-header';
import { SiteFooter } from '@/components/site-footer';
import { ConsentManager } from '@/components/consent-manager';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite(getSiteHost());
  if (!site) return { title: 'Imobiliária' };
  return {
    title: { default: site.tenant.name, template: `%s · ${site.tenant.name}` },
    description: `Imóveis para compra e locação — ${site.tenant.name}`,
    icons: site.branding?.faviconUrl ? { icon: site.branding.faviconUrl } : undefined,
    openGraph: {
      title: site.tenant.name,
      images: site.branding?.ogImageUrl ? [site.branding.ogImageUrl] : undefined,
    },
  };
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const host = getSiteHost();
  const site = await getSite(host);
  const cssVars = brandingToCssVars(site?.branding ?? null);
  const fontsHref = googleFontsHref(site?.branding ?? null);

  return (
    <html lang="pt-BR">
      <body style={cssVars}>
        {/* Fonte do tenant (Google Fonts dinâmico). */}
        <link rel="stylesheet" href={fontsHref} />

        {site ? (
          <>
            <SiteHeader site={site} />
            <main>{children}</main>
            <SiteFooter site={site} />
            <ConsentManager marketing={site.marketing} />
          </>
        ) : (
          <div className="flex min-h-screen items-center justify-center p-6 text-center text-black/50">
            <div>
              <p className="text-lg font-semibold text-black/70">Site indisponível</p>
              <p className="mt-1 text-sm">
                Nenhuma imobiliária encontrada para <code>{host || '(host vazio)'}</code>.
                <br />
                Em desenvolvimento, defina <code>SITE_DEV_TENANT</code> com o slug do tenant.
              </p>
            </div>
          </div>
        )}
      </body>
    </html>
  );
}
