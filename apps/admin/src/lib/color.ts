// CÓPIA de apps/site/src/lib/color.ts — o admin não importa do site (sem packages/).
// Mantenha as duas em sincronia: o preview do branding só é fiel se o cálculo for o mesmo.

/**
 * Utilitários de cor para a camada de tokens do white-label.
 *
 * O Branding do tenant só entrega cores de marca (fundo, header, footer, botão…).
 * Quem escreve *em cima* dessas cores precisa ser decidido em runtime — senão o
 * texto some quando a imobiliária escolhe uma paleta fora do esperado (ex.: footer
 * claro com texto branco fixo). Todo cálculo aqui é síncrono e barato, roda no
 * servidor durante o SSR.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Aceita #rgb, #rrggbb (com ou sem #). Retorna null se não parsear. */
export function parseHex(hex: string | null | undefined): Rgb | null {
  if (!hex) return null;
  const clean = hex.trim().replace(/^#/, '');

  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;

  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;

  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function toHex({ r, g, b }: Rgb): string {
  const part = (n: number) =>
    Math.round(Math.min(255, Math.max(0, n)))
      .toString(16)
      .padStart(2, '0');
  return `#${part(r)}${part(g)}${part(b)}`;
}

/**
 * Luminância relativa (WCAG 2.1). 0 = preto, 1 = branco.
 * https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export function luminance(rgb: Rgb): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(rgb.r) + 0.7152 * channel(rgb.g) + 0.0722 * channel(rgb.b);
}

/** Razão de contraste WCAG entre duas cores (1 a 21). */
export function contrastRatio(a: Rgb, b: Rgb): number {
  const la = luminance(a);
  const lb = luminance(b);
  const lighter = Math.max(la, lb);
  const darker = Math.min(la, lb);
  return (lighter + 0.05) / (darker + 0.05);
}

/** true se a cor é escura o suficiente para pedir texto claro por cima. */
export function isDark(hex: string | null | undefined, fallback = false): boolean {
  const rgb = parseHex(hex);
  if (!rgb) return fallback;
  return luminance(rgb) < 0.5;
}

const WHITE: Rgb = { r: 255, g: 255, b: 255 };
const NEAR_BLACK: Rgb = { r: 15, g: 23, b: 42 }; // slate-900, mais suave que preto puro

/**
 * Escolhe entre texto claro e escuro para máximo contraste sobre `background`.
 * É o coração do white-label: qualquer cor que o tenant escolher recebe um
 * texto legível por cima, sem precisar que ele acerte a combinação.
 */
export function readableOn(background: string | null | undefined, fallback = '#0f172a'): string {
  const bg = parseHex(background);
  if (!bg) return fallback;
  return contrastRatio(bg, WHITE) >= contrastRatio(bg, NEAR_BLACK)
    ? toHex(WHITE)
    : toHex(NEAR_BLACK);
}

/** Mistura duas cores. `amount` 0 = `a` puro, 1 = `b` puro. */
export function mix(a: Rgb, b: Rgb, amount: number): Rgb {
  const t = Math.min(1, Math.max(0, amount));
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

/**
 * Afasta uma cor do fundo em que ela vive, na direção que tiver contraste.
 * Serve para derivar superfícies (card sobre a página) e bordas sem hardcodar
 * cinza: num tema claro o card fica levemente mais escuro que o fundo; num tema
 * escuro, levemente mais claro.
 */
export function shiftFrom(
  base: string | null | undefined,
  amount: number,
  fallback: string,
): string {
  const rgb = parseHex(base);
  if (!rgb) return fallback;
  const target = luminance(rgb) < 0.5 ? WHITE : NEAR_BLACK;
  return toHex(mix(rgb, target, amount));
}

/** Versão rgba() de um hex, para bordas e textos suaves. */
export function alpha(
  hex: string | null | undefined,
  a: number,
  fallback = 'rgba(0,0,0,0.1)',
): string {
  const rgb = parseHex(hex);
  if (!rgb) return fallback;
  return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${a})`;
}

export interface Hsl {
  h: number; // 0–360
  s: number; // 0–1
  l: number; // 0–1
}

export function rgbToHsl({ r, g, b }: Rgb): Hsl {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  const d = max - min;

  if (d === 0) return { h: 0, s: 0, l };

  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  else if (max === gn) h = ((bn - rn) / d + 2) * 60;
  else h = ((rn - gn) / d + 4) * 60;

  return { h, s, l };
}

export function hslToRgb({ h, s, l }: Hsl): Rgb {
  if (s === 0) {
    const v = l * 255;
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const hk = (((h % 360) + 360) % 360) / 360;

  const channel = (t: number) => {
    let tc = t;
    if (tc < 0) tc += 1;
    if (tc > 1) tc -= 1;
    if (tc < 1 / 6) return p + (q - p) * 6 * tc;
    if (tc < 1 / 2) return q;
    if (tc < 2 / 3) return p + (q - p) * (2 / 3 - tc) * 6;
    return p;
  };

  return {
    r: channel(hk + 1 / 3) * 255,
    g: channel(hk) * 255,
    b: channel(hk - 1 / 3) * 255,
  };
}

/**
 * Reescurece uma cor clara preservando seu matiz — um header bege vira um marrom
 * escuro, não um cinza-azulado genérico. Cores praticamente neutras (sem
 * saturação) caem no `neutralDark`, que é mais agradável que um cinza puro.
 */
export function darkenPreservingHue(
  hex: string | null | undefined,
  neutralDark: string,
  targetLightness = 0.13,
): string {
  const rgb = parseHex(hex);
  if (!rgb) return neutralDark;

  const hsl = rgbToHsl(rgb);
  if (hsl.s < 0.06) return neutralDark;

  return toHex(
    hslToRgb({
      h: hsl.h,
      s: Math.min(hsl.s, 0.35),
      l: targetLightness,
    }),
  );
}

/**
 * Ajusta `color` até ele ter contraste suficiente sobre `background`,
 * preservando o matiz.
 *
 * Existe porque uma cor de MARCA é escolhida para ser fundo (com texto legível
 * por cima), e usá-la como TEXTO sobre uma superfície é outro problema: um azul
 * #1d4ed8 tem 8,6:1 sobre branco e apenas 2,1:1 sobre um card escuro. Sem este
 * ajuste, o preço do imóvel some no tema escuro.
 *
 * Caminha a luminosidade HSL na direção que aumenta o contraste, em passos
 * pequenos, e devolve o primeiro valor que passa — ou o extremo, se nem preto
 * nem branco resolverem.
 */
export function ensureContrast(
  color: string | null | undefined,
  background: string,
  minRatio = 4.5,
): string {
  const fg = parseHex(color);
  const bg = parseHex(background);
  if (!fg || !bg) return readableOn(background);
  if (contrastRatio(fg, bg) >= minRatio) return toHex(fg);

  const hsl = rgbToHsl(fg);
  // Fundo escuro pede cor mais clara; fundo claro pede mais escura.
  const dir = luminance(bg) < 0.5 ? 1 : -1;

  for (let step = 1; step <= 20; step++) {
    const l = Math.min(1, Math.max(0, hsl.l + dir * step * 0.05));
    const candidate = hslToRgb({ h: hsl.h, s: hsl.s, l });
    if (contrastRatio(candidate, bg) >= minRatio) return toHex(candidate);
    if (l === 0 || l === 1) break;
  }
  return readableOn(background);
}
