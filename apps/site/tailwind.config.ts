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
        brand: {
          DEFAULT: 'var(--brand-primary)',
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
        footer: 'var(--c-footer-bg)',
      },
      borderRadius: {
        brand: 'var(--brand-radius)',
      },
      fontFamily: {
        sans: ['var(--brand-font)', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['var(--brand-heading-font)', 'var(--brand-font)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
