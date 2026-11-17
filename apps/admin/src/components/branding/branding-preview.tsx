'use client';

import type { CSSProperties } from 'react';
import type { BrandingFormValues } from '@/lib/yup-schemas';
import { contrastWarnings, previewTokens } from '@/lib/theme-preview';

const RADIUS_MAP: Record<string, string> = {
  none: '0px',
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.75rem',
  xl: '1rem',
  full: '9999px',
};

/**
 * Preview ao vivo da vitrine — espelha como o `apps/site` aplica o branding
 * (CSS vars + Google Fonts). Recebe os valores correntes do form (form.watch())
 * e renderiza um mock de header + hero + card de imóvel, atualizando em tempo real.
 *
 * As cores passam pelos mesmos ajustes de contraste da vitrine (`previewTokens`):
 * o que aparece aqui é o que o visitante verá, não o valor cru do form.
 * Em `auto` mostra o tema claro, como o SSR do site.
 */
export function BrandingPreview({ values }: { values: BrandingFormValues }) {
  const radius = RADIUS_MAP[values.radius] ?? RADIUS_MAP.md;
  const mode = values.themeMode === 'dark' ? 'dark' : 'light';
  const t = previewTokens(values, mode);
  const warnings = contrastWarnings(values, mode);
  const headerBg = values.headerStyle === 'transparent' ? 'transparent' : t.headerBg;
  const headerText = values.headerStyle === 'transparent' ? t.fg : t.onHeader;

  const surface: CSSProperties = {
    backgroundColor: t.bg,
    color: t.fg,
    fontFamily: `${values.fontFamily}, system-ui, sans-serif`,
  };
  const headingFont = values.headingFontFamily || values.fontFamily;

  return (
    <div className="space-y-2">
      <div className="overflow-hidden rounded-lg border shadow-sm">
        {/* barra do "navegador" */}
        <div className="flex items-center gap-1.5 border-b bg-muted px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
          <span className="ml-2 truncate text-xs text-muted-foreground">
            {values.themeMode === 'dark' ? '🌙' : '☀️'} sua-imobiliaria.com.br
          </span>
        </div>

        <div style={surface}>
          {/* header */}
          <header
            className="flex items-center justify-between px-4 py-3"
            style={{
              backgroundColor: headerBg,
              color: headerText,
              borderBottom:
                values.headerStyle === 'minimal' ? 'none' : `1px solid ${t.headerBorder}`,
            }}
          >
            <div className="flex items-center gap-2">
              {values.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={values.logoUrl} alt="logo" className="h-6 w-auto object-contain" />
              ) : (
                <span
                  className="text-base font-bold"
                  style={{ fontFamily: `${headingFont}, sans-serif` }}
                >
                  Sua Marca
                </span>
              )}
            </div>
            <nav className="flex items-center gap-3 text-xs">
              <span>Imóveis</span>
              <span>Sobre</span>
              <button
                className="px-2.5 py-1 text-xs font-medium"
                style={{ backgroundColor: t.button, color: t.onButton, borderRadius: radius }}
              >
                Contato
              </button>
            </nav>
          </header>

          {/* hero */}
          <div className="px-4 py-6" style={{ backgroundColor: t.primary, color: t.onPrimary }}>
            <h2 className="text-lg font-bold" style={{ fontFamily: `${headingFont}, sans-serif` }}>
              Encontre o imóvel ideal
            </h2>
            <p className="mt-1 text-xs opacity-90">
              Os melhores imóveis da região, com a sua marca.
            </p>
            <button
              className="mt-3 px-3 py-1.5 text-xs font-semibold"
              style={{ backgroundColor: t.button, color: t.onButton, borderRadius: radius }}
            >
              Ver imóveis
            </button>
          </div>

          {/* card de imóvel */}
          <div className="p-4">
            <div
              className="overflow-hidden border"
              style={{ borderRadius: radius, borderColor: t.border, backgroundColor: t.surface }}
            >
              <div
                className="flex h-20 items-center justify-center text-xs"
                style={{ backgroundColor: `${values.accentColor}22`, color: t.accentOnSurface }}
              >
                foto do imóvel
              </div>
              <div className="p-3">
                <p
                  className="text-sm font-semibold"
                  style={{ fontFamily: `${headingFont}, sans-serif` }}
                >
                  Apartamento 3 quartos
                </p>
                <p className="text-xs" style={{ color: t.fgMuted }}>
                  Centro · 92m²
                </p>
                <p className="mt-1 text-sm font-bold" style={{ color: t.brandOnSurface }}>
                  R$ 650.000
                </p>
              </div>
            </div>
          </div>

          {/* footer */}
          <footer
            className="px-4 py-3 text-xs"
            style={{ backgroundColor: t.footerBg, color: t.onFooter }}
          >
            © Sua Imobiliária · Todos os direitos reservados
          </footer>
        </div>
      </div>

      {warnings.length > 0 && (
        <ul className="space-y-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          {warnings.map((w) => (
            <li key={w.field}>⚠️ {w.message}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
