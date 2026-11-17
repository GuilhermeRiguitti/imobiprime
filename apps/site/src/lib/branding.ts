import type { Branding } from './types';
import {
  alpha,
  ensureContrast,
  contrastRatio,
  darkenPreservingHue,
  isDark,
  parseHex,
  readableOn,
  shiftFrom,
} from './color';

/**
 * Camada de tokens do white-label.
 *
 * O Branding do tenant entrega cores de marca cruas. Aqui elas viram um conjunto
 * de tokens semânticos (superfície, texto, borda, "texto sobre X") em que cada par
 * fundo/texto tem contraste calculado — nenhum componente deve escrever cor fixa.
 *
 * `themeMode` decide como os NEUTROS (fundo, header, footer) se comportam:
 *   light → usa as cores do tenant como vieram
 *   dark  → neutros claros são escurecidos; cores de marca são preservadas
 *   auto  → emite os dois conjuntos, alternando por prefers-color-scheme
 */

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
  font: 'Inter',
};

/** Base neutra usada quando o tema escuro precisa substituir um fundo claro. */
const DARK_BASE = '#0f172a';

/**
 * Tudo que entra no bloco <style> passa por aqui.
 *
 * As cores já chegam validadas por regex hex na API, mas `fontFamily` é
 * `z.string()` livre no contrato — sem sanitizar, um ADMIN do tenant poderia
 * fechar a declaração e injetar CSS arbitrário no próprio site. A camada que
 * monta o CSS é quem deve garantir o escape.
 */
function safeColor(value: string | null | undefined, fallback: string): string {
  return parseHex(value) ? value!.trim() : fallback;
}

/**
 * Respeita a cor de texto escolhida pelo tenant quando ela é legível sobre o
 * fundo (AA, 4.5:1); caso contrário devolve a calculada. Assim uma escolha
 * deliberada é honrada, mas um cinza-claro sobre branco não deixa a página
 * ilegível só porque alguém salvou sem conferir.
 */
function preferIfReadable(
  chosen: string | null | undefined,
  background: string,
  minRatio = 4.5,
): string {
  const fg = parseHex(chosen);
  const bg = parseHex(background);
  if (!fg || !bg) return readableOn(background);
  return contrastRatio(fg, bg) >= minRatio ? chosen!.trim() : readableOn(background);
}

/** Aceita só nomes de fonte plausíveis; devolve já entre aspas. */
function safeFontFamily(value: string | null | undefined, fallback: string): string {
  const raw = (value ?? '').trim();
  const ok = /^[A-Za-z0-9][A-Za-z0-9 _-]{0,48}$/.test(raw);
  return `"${ok ? raw : fallback}"`;
}

export type ThemeMode = 'light' | 'dark';

/**
 * Adapta um NEUTRO ao modo. Em tema escuro, uma cor clara é puxada para perto do
 * preto mantendo um resquício do matiz — assim um header bege continua "bege
 * escuro" em vez de virar cinza genérico. Cores de marca não passam por aqui.
 */
function adaptNeutral(color: string | null | undefined, mode: ThemeMode, fallback: string): string {
  const hex = color ?? fallback;
  if (mode === 'light') return hex;

  if (!parseHex(hex)) return DARK_BASE;
  if (isDark(hex)) return hex;

  return darkenPreservingHue(hex, DARK_BASE);
}

export interface ThemeTokens {
  radius: string;
  font: string;
  headingFont: string;

  /** Cores de marca — preservadas em qualquer modo. */
  primary: string;
  secondary: string;
  accent: string;
  button: string;
  onPrimary: string;
  onAccent: string;
  onButton: string;
  /** A cor de marca ajustada para uso como TEXTO sobre `surface`. */
  brandOnSurface: string;
  accentOnSurface: string;

  /** Superfícies e texto — derivados, sempre com contraste. */
  bg: string;
  fg: string;
  fgMuted: string;
  fgSubtle: string;
  surface: string;
  onSurface: string;
  surfaceMuted: string;
  border: string;

  success: string;
  danger: string;
  /** Sombra de elevação. Preto sutil no claro; mais denso no escuro, onde sombra some. */
  shadow: string;
  /** Scrim para texto sobre imagem. */
  overlay: string;
  /** Anel de foco: a cor primária com alfa. Precisa ser token próprio porque o
   *  modificador de opacidade do Tailwind não opera sobre `var(--x)`. */
  focusRing: string;

  headerBg: string;
  onHeader: string;
  headerBorder: string;

  footerBg: string;
  onFooter: string;
  onFooterMuted: string;
  footerLine: string;

  /** true quando o header é escuro — o header usa isso para escolher o logo. */
  headerIsDark: boolean;
  /** Idem para o footer. */
  footerIsDark: boolean;
}

export function buildTokens(b: Branding | null, mode: ThemeMode): ThemeTokens {
  const primary = safeColor(b?.primaryColor, DEFAULTS.primary);
  const secondary = safeColor(b?.secondaryColor, DEFAULTS.secondary);
  const accent = safeColor(b?.accentColor, DEFAULTS.accent);
  const button = safeColor(b?.buttonColor, DEFAULTS.button);

  const bg = adaptNeutral(b?.backgroundColor, mode, DEFAULTS.bg);
  // O textColor do tenant só é respeitado se contrastar com o fundo resolvido;
  // caso contrário o texto sumiria (ex.: tema escuro com textColor escuro salvo).
  const fg = preferIfReadable(safeColor(b?.textColor, DEFAULTS.text), bg);

  const surface = shiftFrom(bg, 0.04, bg);
  const headerBg = adaptNeutral(b?.headerColor ?? b?.backgroundColor, mode, DEFAULTS.bg);
  const footerBg = adaptNeutral(b?.footerColor ?? b?.secondaryColor, mode, DEFAULTS.secondary);
  const onFooter = readableOn(footerBg);

  return {
    radius: RADIUS_MAP[(b?.radius ?? 'md').toLowerCase()] ?? RADIUS_MAP.md,
    font: safeFontFamily(b?.fontFamily, DEFAULTS.font),
    headingFont: safeFontFamily(b?.headingFontFamily ?? b?.fontFamily, DEFAULTS.font),

    primary,
    secondary,
    accent,
    button,
    brandOnSurface: ensureContrast(primary, surface),
    accentOnSurface: ensureContrast(accent, surface),
    onPrimary: readableOn(primary),
    onAccent: readableOn(accent),
    onButton: preferIfReadable(b?.buttonTextColor, button),

    bg,
    fg,
    fgMuted: alpha(fg, 0.68),
    fgSubtle: alpha(fg, 0.45),
    surface,
    onSurface: readableOn(surface),
    surfaceMuted: shiftFrom(bg, 0.08, bg),
    border: alpha(fg, 0.12),

    // Cores de status precisam contrastar com o fundo resolvido, não com branco.
    success: isDark(bg) ? '#4ade80' : '#15803d',
    danger: isDark(bg) ? '#f87171' : '#b91c1c',
    shadow: isDark(bg) ? 'rgba(0, 0, 0, 0.45)' : 'rgba(15, 23, 42, 0.08)',
    overlay: 'rgba(0, 0, 0, 0.55)',
    focusRing: alpha(primary, 0.3),

    headerBg,
    onHeader: readableOn(headerBg),
    headerBorder: alpha(readableOn(headerBg), 0.12),

    footerBg,
    onFooter,
    onFooterMuted: alpha(onFooter, 0.7),
    footerLine: alpha(onFooter, 0.18),

    headerIsDark: isDark(headerBg),
    footerIsDark: isDark(footerBg),
  };
}

function declarations(t: ThemeTokens): string {
  const vars: Record<string, string> = {
    '--brand-radius': t.radius,
    '--brand-font': t.font,
    '--brand-heading-font': t.headingFont,

    '--brand-primary': t.primary,
    '--brand-secondary': t.secondary,
    '--brand-accent': t.accent,
    '--brand-button': t.button,
    '--c-on-primary': t.onPrimary,
    '--c-brand-on-surface': t.brandOnSurface,
    '--c-accent-on-surface': t.accentOnSurface,
    '--c-on-accent': t.onAccent,
    '--c-on-button': t.onButton,

    '--c-bg': t.bg,
    '--c-fg': t.fg,
    '--c-fg-muted': t.fgMuted,
    '--c-fg-subtle': t.fgSubtle,
    '--c-surface': t.surface,
    '--c-on-surface': t.onSurface,
    '--c-surface-muted': t.surfaceMuted,
    '--c-border': t.border,
    '--c-success': t.success,
    '--c-danger': t.danger,
    '--c-shadow': t.shadow,
    '--c-overlay': t.overlay,
    '--c-focus-ring': t.focusRing,

    '--c-header-bg': t.headerBg,
    '--c-on-header': t.onHeader,
    '--c-header-border': t.headerBorder,

    '--c-footer-bg': t.footerBg,
    '--c-on-footer': t.onFooter,
    '--c-on-footer-muted': t.onFooterMuted,
    '--c-footer-line': t.footerLine,
  };

  return Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(';');
}

/**
 * CSS com as variáveis do tenant, pronto para um <style> no layout.
 * Em `auto`, o bloco de tema escuro só entra sob prefers-color-scheme: dark.
 */
export function themeCss(b: Branding | null): string {
  const mode = (b?.themeMode ?? 'light').toLowerCase();

  if (mode === 'auto') {
    const light = declarations(buildTokens(b, 'light'));
    const dark = declarations(buildTokens(b, 'dark'));
    return `:root{${light}}@media (prefers-color-scheme:dark){:root{${dark}}}`;
  }

  const resolved: ThemeMode = mode === 'dark' ? 'dark' : 'light';
  return `:root{${declarations(buildTokens(b, resolved))}}`;
}

/**
 * Tokens resolvidos no servidor, para decisões que o CSS não resolve
 * (ex.: escolher entre logo claro e escuro). Em `auto` assume o modo claro,
 * já que a preferência do visitante só é conhecida no navegador.
 */
export function resolveTokens(b: Branding | null): ThemeTokens {
  const mode = (b?.themeMode ?? 'light').toLowerCase();
  return buildTokens(b, mode === 'dark' ? 'dark' : 'light');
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
