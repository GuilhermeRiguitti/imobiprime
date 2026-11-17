import type { Config } from 'tailwindcss';

/**
 * As cores aqui apontam para as CSS variables que o layout injeta a partir do
 * Branding do tenant (ver src/lib/branding.ts). Nenhum componente deve usar cor
 * literal do Tailwind — é isso que mantém o white-label sem vazamentos.
 */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'var(--c-bg)',
        fg: {
          DEFAULT: 'var(--c-fg)',
          muted: 'var(--c-fg-muted)',
          subtle: 'var(--c-fg-subtle)',
        },
        surface: {
          DEFAULT: 'var(--c-surface)',
          muted: 'var(--c-surface-muted)',
          fg: 'var(--c-on-surface)',
        },
        line: 'var(--c-border)',
        success: 'var(--c-success)',
        danger: 'var(--c-danger)',
        focus: 'var(--c-focus-ring)',
        brand: {
          DEFAULT: 'var(--brand-primary)',
          // Para TEXTO sobre superfície — a cor de marca ajustada por contraste.
          ink: 'var(--c-brand-on-surface)',
          'accent-ink': 'var(--c-accent-on-surface)',
          secondary: 'var(--brand-secondary)',
          accent: 'var(--brand-accent)',
          button: 'var(--brand-button)',
        },
        on: {
          brand: 'var(--c-on-primary)',
          accent: 'var(--c-on-accent)',
          button: 'var(--c-on-button)',
          header: 'var(--c-on-header)',
          footer: 'var(--c-on-footer)',
          'footer-muted': 'var(--c-on-footer-muted)',
        },
        header: {
          DEFAULT: 'var(--c-header-bg)',
          line: 'var(--c-header-border)',
        },
        footer: {
          DEFAULT: 'var(--c-footer-bg)',
          line: 'var(--c-footer-line)',
        },
      },
      borderRadius: {
        brand: 'var(--brand-radius)',
      },
      boxShadow: {
        // Pareadas com borda: no tema escuro a sombra quase some, e a borda
        // é quem sustenta a separação entre superfície e fundo.
        card: '0 1px 2px var(--c-shadow), 0 2px 8px var(--c-shadow)',
        lift: '0 4px 12px var(--c-shadow), 0 12px 32px var(--c-shadow)',
        panel: '0 1px 3px var(--c-shadow)',
      },
      transitionTimingFunction: {
        // Easing "expo out" das referências: rápido no início, pousa devagar.
        expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      fontSize: {
        hero: ['clamp(2.6rem, 1.4rem + 5.4vw, 6.25rem)', { lineHeight: '0.95', letterSpacing: '-0.04em' }],
        display: ['clamp(2rem, 1.4rem + 2.6vw, 3.25rem)', { lineHeight: '1.08', letterSpacing: '-0.02em' }],
        title: ['clamp(1.5rem, 1.2rem + 1.2vw, 2rem)', { lineHeight: '1.15', letterSpacing: '-0.015em' }],
        section: ['clamp(1.25rem, 1.1rem + 0.7vw, 1.5rem)', { lineHeight: '1.2', letterSpacing: '-0.01em' }],
      },
      maxWidth: {
        site: '76rem',
      },
      fontFamily: {
        sans: ['var(--brand-font)', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['var(--brand-heading-font)', 'var(--brand-font)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
