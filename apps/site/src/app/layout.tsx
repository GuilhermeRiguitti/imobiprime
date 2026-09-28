import './globals.css';
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { themeCss, googleFontsHref } from '@/lib/branding';
import { ConsentManager } from '@/components/consent-manager';
import { getTemplate } from '@/templates/registry';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite(getSiteHost());
  if (!site) return { title: 'Imobiliária' };
  return {
    // Base das URLs absolutas (canonical, og:url, imagens relativas). Sempre o
    // host canônico — nunca o da requisição — senão cada hostname do tenant
    // declararia a si mesmo como canônico (doc 06 §6).
    metadataBase: new URL(`https://${site.tenant.canonicalHost}`),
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
  const branding = site?.branding ?? null;

  // Tokens do tenant. O conteúdo é montado só com valores sanitizados em
  // src/lib/branding.ts (cores validadas como hex, fontes por allowlist).
  const css = themeCss(branding);
  const fontsHref = googleFontsHref(branding);
  const { Header, Footer } = getTemplate(branding?.template);
  const mode = (branding?.themeMode ?? 'light').toLowerCase();
  const colorScheme = mode === 'dark' ? 'dark' : mode === 'auto' ? 'light dark' : 'light';

  return (
    <html lang="pt-BR" style={{ colorScheme }}>
      <body>
        {/* Precisa vir antes do conteúdo para que as variáveis já estejam
            definidas na primeira pintura. */}
        <style dangerouslySetInnerHTML={{ __html: css }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href={fontsHref} />

        {site ? (
          <>
            <a
              href="#conteudo"
              className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-brand focus:bg-brand focus:px-4 focus:py-2 focus:text-on-brand"
            >
              Pular para o conteúdo
            </a>
            <Header site={site} />
            <main id="conteudo">{children}</main>
            <Footer site={site} />
            <ConsentManager marketing={site.marketing} />
          </>
        ) : (
          <div className="flex min-h-screen items-center justify-center p-6 text-center text-fg-muted">
            <div>
              <p className="text-lg font-semibold text-fg">Site indisponível</p>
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
