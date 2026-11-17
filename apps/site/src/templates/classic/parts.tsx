import type { ReactNode } from 'react';
import type { Property } from '@/lib/types';

/**
 * Peças do template clássico (ver DESIGN.md). Ícones inline com `currentColor`
 * — herdam a cor do contexto, então funcionam sobre foto, sobre a cor de marca
 * e sobre a superfície sem variante própria.
 */

type IconProps = { className?: string };

const iconBase = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.75,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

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
      <path d="M4 7h16M4 12h16M4 17h16" />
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

export function SearchIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

export function PinIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
  );
}

export function PhoneIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M5 4h3l2 5-2.5 1.5a11 11 0 0 0 6 6L15 14l5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    </svg>
  );
}

export function MailIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3 7 9 6 9-6" />
    </svg>
  );
}

export function ClockIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function BadgeIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M12 3 4 6v6c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V6l-8-3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function BedIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M3 18v-7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v7M3 15h18M3 18v2M21 18v2M7 9V6h4v3" />
    </svg>
  );
}

export function BathIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <path d="M4 12h16v3a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-3ZM6 12V6a2 2 0 0 1 3.5-1.3M7 19l-1 2M17 19l1 2" />
    </svg>
  );
}

export function AreaIcon({ className = 'h-4 w-4' }: IconProps) {
  return (
    <svg {...iconBase} className={className}>
      <rect x="4" y="4" width="16" height="16" rx="1.5" />
      <path d="M4 9h3M4 14h2M9 4v3M14 4v2" />
    </svg>
  );
}

/** Glifo do WhatsApp (balão com telefone), em `currentColor` para seguir o botão. */
export function WhatsAppIcon({ className = 'h-5 w-5' }: IconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

/**
 * Rótulo sobre FOTO (finalidade, nº de fotos). Preto com alfa é proposital: o
 * fundo é uma imagem arbitrária, não uma superfície do tema (mesma exceção do
 * `Badge tone="overlay"` em components/ui). Opaco o bastante para ler sem hover.
 */
export function PhotoBadge({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
      {children}
    </span>
  );
}

export type Spec = {
  key: string;
  icon: (p: IconProps) => JSX.Element;
  value: string;
  label: string;
};

/**
 * Características que decidem a visita, na ordem em que o visitante compara.
 * Zero ou vazio não aparece: "0 quartos" numa sala comercial só polui o card.
 * (Vagas de garagem entram aqui quando o cadastro de imóvel tiver o campo.)
 */
export function specsOf(property: Property): Spec[] {
  const out: Spec[] = [];
  if (property.bedrooms) {
    out.push({
      key: 'bedrooms',
      icon: BedIcon,
      value: String(property.bedrooms),
      label: property.bedrooms === 1 ? 'quarto' : 'quartos',
    });
  }
  if (property.bathrooms) {
    out.push({
      key: 'bathrooms',
      icon: BathIcon,
      value: String(property.bathrooms),
      label: property.bathrooms === 1 ? 'banheiro' : 'banheiros',
    });
  }
  if (property.areaM2) {
    out.push({
      key: 'area',
      icon: AreaIcon,
      value: property.areaM2.toLocaleString('pt-BR', { maximumFractionDigits: 2 }),
      label: 'm²',
    });
  }
  return out;
}

/**
 * Botão de WhatsApp. Usa a cor de botão da marca (não o verde do WhatsApp):
 * nenhuma cor fixa nova na vitrine, e o glifo já identifica o canal.
 */
export function WhatsAppButton({
  href,
  children = 'WhatsApp',
  className = '',
  size = 'md',
}: {
  href: string;
  children?: ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizes = {
    sm: 'h-10 px-4 text-sm',
    md: 'h-11 px-5 text-sm',
    lg: 'h-12 px-6 text-base',
  } as const;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center gap-2 rounded-brand bg-brand-button font-semibold text-on-button transition-opacity hover:opacity-90 ${sizes[size]} ${className}`}
    >
      <WhatsAppIcon className="h-5 w-5 flex-none" />
      {children}
    </a>
  );
}
