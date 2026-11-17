'use client';

import type { CSSProperties, ReactNode } from 'react';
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

const t = (v: string | undefined) => (v && v.trim() ? v.trim() : undefined);

/**
 * Preview ao vivo da vitrine (template Clássico) — espelha como o `apps/site`
 * aplica o branding e os textos: mesma ordem de blocos, mesma regra de "campo
 * vazio = bloco oculto" (ADR-031). Recebe os valores correntes do form.
 *
 * As cores passam pelos mesmos ajustes de contraste da vitrine (`previewTokens`):
 * o que aparece aqui é o que o visitante verá, não o valor cru do form.
 * Em `auto` mostra o tema claro, como o SSR do site. O card de imóvel é um
 * exemplo ilustrativo — no site entram os imóveis cadastrados.
 */
export function BrandingPreview({
  values,
  tenantName,
}: {
  values: BrandingFormValues;
  tenantName: string;
}) {
  const radius = RADIUS_MAP[values.radius] ?? RADIUS_MAP.md;
  const mode = values.themeMode === 'dark' ? 'dark' : 'light';
  const tk = previewTokens(values, mode);
  const warnings = contrastWarnings(values, mode);
  const transparent = values.headerStyle === 'transparent';
  const headingFont = {
    fontFamily: `${values.headingFontFamily || values.fontFamily}, sans-serif`,
  };

  const c = values.content ?? {};
  const info = values.contactInfo ?? {};
  const whatsapp = t(values.socialLinks?.whatsapp);
  const phone = t(info.phone);
  const banner = values.banners?.find((b) => t(b.imageUrl))?.imageUrl;
  const heroTitle = t(c.heroTitle) ?? tenantName;
  const heroSubtitle = t(c.heroSubtitle);
  const onPhoto = !!banner;

  const surface: CSSProperties = {
    backgroundColor: tk.bg,
    color: tk.fg,
    fontFamily: `${values.fontFamily}, system-ui, sans-serif`,
  };
  const button: CSSProperties = {
    backgroundColor: tk.button,
    color: tk.onButton,
    borderRadius: radius,
  };

  const header = (
    <header
      className="flex items-center justify-between gap-2 px-3 py-2.5"
      style={{
        backgroundColor: transparent ? 'transparent' : tk.headerBg,
        color: transparent ? (onPhoto ? '#ffffff' : tk.onPrimary) : tk.onHeader,
        borderBottom:
          transparent || values.headerStyle === 'minimal' ? 'none' : `1px solid ${tk.headerBorder}`,
      }}
    >
      {values.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={values.logoUrl} alt="logo" className="h-5 w-auto max-w-[90px] object-contain" />
      ) : (
        <span className="truncate text-xs font-semibold" style={headingFont}>
          {tenantName}
        </span>
      )}
      <div className="flex items-center gap-2 text-[10px]">
        <span className="opacity-85">Imóveis</span>
        <span className="opacity-85">Contato</span>
        {whatsapp && (
          <span className="px-2 py-1 font-semibold" style={button}>
            WhatsApp
          </span>
        )}
      </div>
    </header>
  );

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
          {!transparent && header}

          {/* topo: foto (banner) ou cor da marca, com título e busca */}
          <div
            className="relative px-3 pb-8 pt-3"
            style={{
              backgroundColor: tk.primary,
              color: onPhoto ? '#ffffff' : tk.onPrimary,
              ...(onPhoto
                ? {
                    backgroundImage: `linear-gradient(to top, rgba(0,0,0,.75), rgba(0,0,0,.35)), url("${banner}")`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }
                : {}),
            }}
          >
            {transparent && <div className="-mx-3 -mt-3 mb-2">{header}</div>}
            <div className="pt-8">
              <p className="text-base font-semibold leading-tight" style={headingFont}>
                {heroTitle}
              </p>
              {heroSubtitle && <p className="mt-1 text-[11px] opacity-90">{heroSubtitle}</p>}
            </div>
          </div>
          <div className="relative z-10 -mt-5 px-3">
            <div
              className="space-y-1.5 border p-2"
              style={{ borderRadius: radius, borderColor: tk.border, backgroundColor: tk.surface }}
            >
              <div className="flex gap-1 text-[10px] font-semibold">
                <span
                  className="px-2 py-0.5"
                  style={{ backgroundColor: tk.bg, borderRadius: radius }}
                >
                  Comprar
                </span>
                <span className="px-2 py-0.5" style={{ color: tk.fgMuted }}>
                  Alugar
                </span>
              </div>
              <div className="flex gap-1.5">
                <span
                  className="flex-1 truncate border px-2 py-1 text-[10px]"
                  style={{
                    borderRadius: radius,
                    borderColor: tk.border,
                    backgroundColor: tk.bg,
                    color: tk.fgMuted,
                  }}
                >
                  Cidade ou bairro
                </span>
                <span className="px-2.5 py-1 text-[10px] font-semibold" style={button}>
                  Buscar
                </span>
              </div>
            </div>
          </div>

          {/* imóveis */}
          <div className="px-3 pb-3 pt-4">
            <p className="text-sm font-semibold" style={headingFont}>
              {t(c.featuredTitle) ?? 'Imóveis'}
            </p>
            {t(c.featuredDescription) && (
              <p className="text-[10px]" style={{ color: tk.fgMuted }}>
                {c.featuredDescription}
              </p>
            )}
            <div
              className="mt-2 overflow-hidden border"
              style={{ borderRadius: radius, borderColor: tk.border, backgroundColor: tk.bg }}
            >
              <div
                className="flex h-14 items-center justify-center text-[10px]"
                style={{ backgroundColor: `${values.accentColor}22`, color: tk.accentOnSurface }}
              >
                foto do imóvel (exemplo)
              </div>
              <div className="flex items-end justify-between p-2">
                <div>
                  <p className="text-sm font-semibold" style={headingFont}>
                    R$ 650.000
                  </p>
                  <p className="text-[10px]" style={{ color: tk.fgMuted }}>
                    Centro · 3 quartos · 92 m²
                  </p>
                </div>
                {whatsapp && (
                  <span
                    className="rounded-full border px-1.5 text-[9px]"
                    style={{ borderColor: tk.border }}
                  >
                    WA
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* contato */}
          <div className="px-3 py-3" style={{ backgroundColor: tk.surface }}>
            <p className="text-sm font-semibold" style={headingFont}>
              {t(c.contactTitle) ?? 'Contato'}
            </p>
            {t(c.contactText) && (
              <p className="mt-0.5 line-clamp-2 text-[10px]" style={{ color: tk.fgMuted }}>
                {c.contactText}
              </p>
            )}
            <div className="mt-1.5 space-y-0.5 text-[10px]" style={{ color: tk.fgMuted }}>
              {whatsapp && (
                <span className="mb-1 inline-block px-2 py-1 font-semibold" style={button}>
                  Falar no WhatsApp
                </span>
              )}
              <Line value={phone} />
              <Line value={t(info.email)} />
              <Line value={t(info.address)} />
              <Line value={t(info.businessHours)} />
            </div>
          </div>

          {/* rodapé */}
          <footer
            className="space-y-1 px-3 py-3 text-[10px]"
            style={{ backgroundColor: tk.footerBg, color: tk.onFooter }}
          >
            <p className="text-xs font-semibold" style={headingFont}>
              {tenantName}
            </p>
            {t(c.aboutText) && <p className="line-clamp-2 opacity-75">{c.aboutText}</p>}
            {t(info.creci) && <p className="opacity-75">{info.creci}</p>}
            <p className="pt-1 opacity-75">
              © {tenantName} · <u>Seus dados (LGPD)</u>
            </p>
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

function Line({ value }: { value?: string }): ReactNode {
  return value ? <p className="truncate">{value}</p> : null;
}
