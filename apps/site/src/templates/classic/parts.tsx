import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * Peças editoriais do template clássico (ver DESIGN.md). Ícones inline com
 * `currentColor` — herdam a cor do contexto, então funcionam sobre foto, sobre
 * a cor de marca e sobre a superfície sem variante própria.
 */

type IconProps = { className?: string };

const iconBase = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function ArrowUpRight({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M7 17 17 7M8 7h9v9" />
    </svg>
  );
}

export function ArrowRight({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M4 12h16m-6-6 6 6-6 6" />
    </svg>
  );
}

export function ArrowLeft({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M20 12H4m6-6-6 6 6 6" />
    </svg>
  );
}

export function ChevronDown({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function MenuIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M4 8h16M4 16h16" />
    </svg>
  );
}

export function CloseIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </svg>
  );
}

/** Índice de dois dígitos: 1 → "01". */
export function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Rótulo pequeno em caixa alta — a "voz" de sistema do template. */
export function Eyebrow({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-3 text-[11px] font-medium uppercase tracking-[0.2em] ${className}`}
    >
      {children}
    </span>
  );
}

/** Abertura de seção: "01 — Destaques", título grande e ação à direita. */
export function SectionIntro({
  index,
  label,
  title,
  description,
  action,
}: {
  index: string;
  label: string;
  title: ReactNode;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-10 grid gap-6 border-t border-line pt-6 sm:mb-14 lg:grid-cols-12">
      <Eyebrow className="text-fg-subtle lg:col-span-3">
        <span className="tabular-nums text-fg">{index}</span>
        <span aria-hidden="true" className="h-px w-8 bg-line" />
        {label}
      </Eyebrow>
      <div className="flex flex-wrap items-end justify-between gap-6 lg:col-span-9">
        <div className="max-w-2xl">
          <h2 className="font-heading text-title font-medium tracking-tight">{title}</h2>
          {description && <p className="mt-3 leading-relaxed text-fg-muted">{description}</p>}
        </div>
        {action}
      </div>
    </div>
  );
}

/** Link de texto com seta diagonal que desliza no hover. */
export function ArrowLink({
  href,
  children,
  external = false,
  className = '',
}: {
  href: string;
  children: ReactNode;
  external?: boolean;
  className?: string;
}) {
  const cls = `group/al inline-flex items-center gap-2 border-b border-current pb-1 text-sm font-medium transition-opacity hover:opacity-70 ${className}`;
  const inner = (
    <>
      {children}
      <ArrowUpRight className="h-4 w-4 transition-transform duration-500 ease-expo group-hover/al:-translate-y-0.5 group-hover/al:translate-x-0.5" />
    </>
  );
  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
        {inner}
      </a>
    );
  }
  return (
    <Link href={href} className={cls}>
      {inner}
    </Link>
  );
}

/**
 * Badge de vidro para usar SOBRE FOTO. Branco/preto com alfa é proposital: o
 * fundo é uma imagem arbitrária, não uma superfície do tema (mesma exceção do
 * `Badge tone="overlay"` em components/ui).
 */
export function GlassBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/40 bg-black/25 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.14em] text-white backdrop-blur-md">
      {children}
    </span>
  );
}
