import type { SiteConfig, SocialLinks } from './types';

/**
 * Dados de contato e conteúdo do tenant, já limpos para o template.
 *
 * Regra do ADR-031: o que não foi cadastrado vem `undefined` e o bloco
 * correspondente some — o template nunca completa com texto genérico. Por isso
 * todo campo passa por `text()`, que trata string só com espaços como ausente.
 */

function text(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

/** Só dígitos; "11 9999-9999" e "https://wa.me/55119…" viram o mesmo número. */
function digits(v: unknown): string | undefined {
  const d = typeof v === 'string' ? v.replace(/\D/g, '') : '';
  return d.length >= 8 ? d : undefined;
}

export const SOCIAL_LABELS: Record<Exclude<keyof SocialLinks, 'whatsapp'>, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  website: 'Site',
};

export interface SiteContact {
  name: string;
  whatsapp?: string;
  phone?: string;
  email?: string;
  address?: string;
  hours?: string;
  creci?: string;
  /** Redes com URL, na ordem de `SOCIAL_LABELS` (WhatsApp tem tratamento próprio). */
  socials: { key: keyof typeof SOCIAL_LABELS; label: string; href: string }[];
}

export function contactOf(site: SiteConfig): SiteContact {
  const info = site.branding?.contactInfo ?? {};
  const social = site.branding?.socialLinks ?? {};
  return {
    name: site.tenant.name,
    whatsapp: digits(social.whatsapp),
    phone: text(info.phone),
    email: text(info.email),
    address: text(info.address),
    hours: text(info.businessHours),
    creci: text(info.creci),
    socials: (Object.keys(SOCIAL_LABELS) as (keyof typeof SOCIAL_LABELS)[])
      .map((key) => ({ key, label: SOCIAL_LABELS[key], href: text(social[key]) }))
      .filter(
        (s): s is { key: keyof typeof SOCIAL_LABELS; label: string; href: string } => !!s.href,
      ),
  };
}

export interface SiteContent {
  heroTitle?: string;
  heroSubtitle?: string;
  featuredTitle?: string;
  featuredDescription?: string;
  contactTitle?: string;
  contactText?: string;
  aboutText?: string;
}

export function contentOf(site: SiteConfig): SiteContent {
  const c = site.branding?.content ?? {};
  return {
    heroTitle: text(c.heroTitle),
    heroSubtitle: text(c.heroSubtitle),
    featuredTitle: text(c.featuredTitle),
    featuredDescription: text(c.featuredDescription),
    contactTitle: text(c.contactTitle),
    contactText: text(c.contactText),
    aboutText: text(c.aboutText),
  };
}

export function whatsappHref(number: string, message?: string): string {
  return `https://wa.me/${number}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
}

/** Mensagem pronta para o WhatsApp a partir de um imóvel — o corretor já sabe de qual se trata. */
export function propertyWhatsappHref(
  number: string,
  property: { id: string; title: string },
  canonicalHost: string,
): string {
  return whatsappHref(
    number,
    `Olá! Tenho interesse no imóvel "${property.title}" (https://${canonicalHost}/imoveis/${property.id})`,
  );
}

/** `tel:` só com dígitos e o `+` inicial. */
export function telHref(phone: string): string {
  const clean = phone.replace(/[^\d+]/g, '');
  return `tel:${clean}`;
}
