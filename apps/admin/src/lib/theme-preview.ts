import type { BrandingFormValues } from './yup-schemas';
import {
  alpha,
  contrastRatio,
  darkenPreservingHue,
  ensureContrast,
  isDark,
  parseHex,
  readableOn,
  shiftFrom,
} from './color';

/**
 * Espelho de `buildTokens` (apps/site/src/lib/branding.ts), só com os pares que
 * o preview desenha. O preview precisa mostrar o que a vitrine REALMENTE vai
 * renderizar — inclusive as correções automáticas de contraste — senão o admin
 * vê uma combinação ilegível que no site sai corrigida (ou vice-versa).
 */

const MIN_RATIO = 4.5;
const DARK_BASE = '#0f172a';

export type PreviewMode = 'light' | 'dark';

function adaptNeutral(color: string, mode: PreviewMode): string {
  if (mode === 'light') return color;
  if (!parseHex(color)) return DARK_BASE;
  if (isDark(color)) return color;
  return darkenPreservingHue(color, DARK_BASE);
}

function preferIfReadable(chosen: string, background: string): string {
  const fg = parseHex(chosen);
  const bg = parseHex(background);
  if (!fg || !bg) return readableOn(background);
  return contrastRatio(fg, bg) >= MIN_RATIO ? chosen : readableOn(background);
}

export interface PreviewTokens {
  bg: string;
  fg: string;
  fgMuted: string;
  surface: string;
  border: string;
  primary: string;
  onPrimary: string;
  brandOnSurface: string;
  accentOnSurface: string;
  button: string;
  onButton: string;
  headerBg: string;
  onHeader: string;
  headerBorder: string;
  footerBg: string;
  onFooter: string;
}

export function previewTokens(v: BrandingFormValues, mode: PreviewMode): PreviewTokens {
  const bg = adaptNeutral(v.backgroundColor, mode);
  const fg = preferIfReadable(v.textColor, bg);
  const surface = shiftFrom(bg, 0.04, bg);
  const headerBg = adaptNeutral(v.headerColor || v.backgroundColor, mode);
  const onHeader = readableOn(headerBg);
  const footerBg = adaptNeutral(v.footerColor || v.secondaryColor, mode);

  return {
    bg,
    fg,
    fgMuted: alpha(fg, 0.68),
    surface,
    border: alpha(fg, 0.12),
    primary: v.primaryColor,
    onPrimary: readableOn(v.primaryColor),
    brandOnSurface: ensureContrast(v.primaryColor, surface),
    accentOnSurface: ensureContrast(v.accentColor, surface),
    button: v.buttonColor,
    onButton: preferIfReadable(v.buttonTextColor, v.buttonColor),
    headerBg,
    onHeader,
    headerBorder: alpha(onHeader, 0.12),
    footerBg,
    onFooter: readableOn(footerBg),
  };
}

export interface ContrastWarning {
  field: 'textColor' | 'buttonTextColor';
  message: string;
}

/**
 * Pares em que o tenant escolhe as DUAS cores. Quando o contraste não chega a
 * 4,5:1 (WCAG AA), a vitrine descarta a cor de texto escolhida — avisamos para
 * que isso não pareça um bug ("salvei amarelo e saiu preto").
 */
export function contrastWarnings(v: BrandingFormValues, mode: PreviewMode): ContrastWarning[] {
  const t = previewTokens(v, mode);
  const out: ContrastWarning[] = [];
  const label = (hex: string) => (hex.toLowerCase() === '#ffffff' ? 'branco' : 'escuro');

  if (t.fg.toLowerCase() !== v.textColor.toLowerCase()) {
    out.push({
      field: 'textColor',
      message:
        mode === 'dark'
          ? `No tema escuro, a cor do texto não contrasta com o fundo — o site usará texto ${label(t.fg)}.`
          : `A cor do texto tem pouco contraste com o fundo — o site usará texto ${label(t.fg)}.`,
    });
  }
  if (t.onButton.toLowerCase() !== v.buttonTextColor.toLowerCase()) {
    out.push({
      field: 'buttonTextColor',
      message: `O texto do botão tem pouco contraste com a cor do botão — o site usará texto ${label(t.onButton)}.`,
    });
  }
  return out;
}
