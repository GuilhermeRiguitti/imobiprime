import Link from 'next/link';
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from 'react';

/**
 * Primitivos da vitrine. Existem para que os templates componham telas sem
 * repetir classes — e para que nenhuma cor literal volte a entrar no caminho
 * (ver ADR-020). Todo valor visual aqui sai dos tokens do tenant.
 */

export function Container({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mx-auto w-full max-w-site px-4 sm:px-6 ${className}`}>{children}</div>;
}

export function Section({
  children,
  className = '',
  id,
  tone = 'default',
}: {
  children: ReactNode;
  className?: string;
  id?: string;
  /** `muted` destaca a faixa do fundo da página sem precisar de cor nova. */
  tone?: 'default' | 'muted';
}) {
  return (
    <section
      id={id}
      className={`py-12 sm:py-16 ${tone === 'muted' ? 'bg-surface-muted' : ''} ${className}`}
    >
      {children}
    </section>
  );
}

export function SectionHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-heading text-section font-bold">{title}</h2>
        {description && <p className="mt-1 text-sm text-fg-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

const VARIANTS = {
  primary: 'bg-brand-button text-on-button hover:opacity-90 shadow-panel',
  outline: 'border border-line text-fg hover:bg-surface-muted',
  ghost: 'text-fg-muted hover:text-fg hover:bg-surface-muted',
} as const;

const SIZES = {
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-6 py-3 text-base',
} as const;

type Variant = keyof typeof VARIANTS;
type Size = keyof typeof SIZES;

function buttonClasses(variant: Variant, size: Size, className = ''): string {
  return `inline-flex items-center justify-center gap-2 rounded-brand font-semibold transition disabled:opacity-60 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button {...props} className={buttonClasses(variant, size, className)} />;
}

export function ButtonLink({
  href,
  variant = 'primary',
  size = 'md',
  className,
  external,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: Variant;
  size?: Size;
  external?: boolean;
}) {
  const cls = buttonClasses(variant, size, className);
  if (external) {
    return <a {...props} href={href} target="_blank" rel="noopener noreferrer" className={cls} />;
  }
  return <Link {...props} href={href} className={cls} />;
}

export function Badge({
  children,
  tone = 'accent',
}: {
  children: ReactNode;
  tone?: 'accent' | 'neutral' | 'brand' | 'overlay';
}) {
  const tones = {
    accent: 'bg-brand-accent text-on-accent',
    brand: 'bg-brand text-on-brand',
    neutral: 'bg-surface-muted text-fg-muted',
    // Sobre foto: vidro escuro com texto claro. Aqui a cor é fixa de propósito,
    // pela mesma razão do scrim do hero — o fundo é uma imagem arbitrária, não
    // uma superfície do tema, então derivar do branding não ajudaria.
    overlay: 'bg-black/65 text-white backdrop-blur-sm',
  } as const;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

/** Rótulo + controle. O controle recebe as classes de campo via `fieldClass`. */
export function Field({
  label,
  htmlFor,
  children,
  className = '',
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label htmlFor={htmlFor} className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wide text-fg-subtle">{label}</span>
      {children}
    </label>
  );
}

/** Classes compartilhadas por input/select/textarea — um só lugar para ajustar. */
export const fieldClass =
  'w-full rounded-brand border border-line bg-bg px-3 py-2.5 text-sm text-fg outline-none transition placeholder:text-fg-subtle focus:border-brand focus:ring-2 focus:ring-focus';

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-brand border border-dashed border-line px-6 py-14 text-center">
      <p className="font-heading text-lg font-semibold">{title}</p>
      {description && <p className="mx-auto mt-1 max-w-md text-sm text-fg-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

/** Placeholder de carregamento que respeita a paleta do tenant. */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-brand bg-surface-muted ${className}`} />;
}
