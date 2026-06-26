import type { CSSProperties } from 'react';
import type { Branding } from './types';

const RADIUS_MAP: Record<string, string> = {
  none: '0px',
  sm: '0.25rem',
  md: '0.5rem',
  lg: '0.75rem',
  xl: '1rem',
  full: '9999px',
};

const DEFAULTS = {
  primary: '#2563eb',
  secondary: '#1e293b',
  accent: '#0ea5e9',
  bg: '#ffffff',
  text: '#0f172a',
  button: '#2563eb',
  buttonText: '#ffffff',
  font: 'Inter',
};

/** Converte o Branding do tenant em CSS variables aplicadas no <body>. */
export function brandingToCssVars(b: Branding | null): CSSProperties {
  const vars: Record<string, string> = {
    '--brand-primary': b?.primaryColor ?? DEFAULTS.primary,
    '--brand-secondary': b?.secondaryColor ?? DEFAULTS.secondary,
    '--brand-accent': b?.accentColor ?? DEFAULTS.accent,
    '--brand-bg': b?.backgroundColor ?? DEFAULTS.bg,
    '--brand-text': b?.textColor ?? DEFAULTS.text,
    '--brand-button': b?.buttonColor ?? DEFAULTS.button,
    '--brand-button-text': b?.buttonTextColor ?? DEFAULTS.buttonText,
    '--brand-header': b?.headerColor ?? b?.backgroundColor ?? DEFAULTS.bg,
    '--brand-footer': b?.footerColor ?? b?.secondaryColor ?? DEFAULTS.secondary,
    '--brand-radius': RADIUS_MAP[b?.radius ?? 'md'] ?? RADIUS_MAP.md,
    '--brand-font': b?.fontFamily ?? DEFAULTS.font,
    '--brand-heading-font': b?.headingFontFamily ?? b?.fontFamily ?? DEFAULTS.font,
  };
  return vars as CSSProperties;
}

/** Monta a URL do Google Fonts para as fontes do tenant. */
export function googleFontsHref(b: Branding | null): string {
  const families = new Set<string>();
  families.add(b?.fontFamily ?? DEFAULTS.font);
  if (b?.headingFontFamily) families.add(b.headingFontFamily);

  const query = [...families]
    .map((f) => `family=${encodeURIComponent(f)}:wght@400;500;600;700`)
    .join('&');
  return `https://fonts.googleapis.com/css2?${query}&display=swap`;
}

export function formatPrice(price: string | null, purpose: string): string {
  if (!price) return 'Consulte';
  const value = Number(price);
  if (Number.isNaN(value)) return 'Consulte';
  const formatted = value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
  return purpose === 'RENT' || purpose === 'BOTH' ? `${formatted}/mês` : formatted;
}
