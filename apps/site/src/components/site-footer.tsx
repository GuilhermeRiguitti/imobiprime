import type { SiteConfig, SocialLinks } from '@/lib/types';

const SOCIAL_LABELS: Record<keyof SocialLinks, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  website: 'Site',
};

export function SiteFooter({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const social = branding?.socialLinks ?? {};
  const entries = (Object.entries(social) as [keyof SocialLinks, string | undefined][]).filter(
    ([, v]) => !!v,
  ) as [keyof SocialLinks, string][];

  return (
    <footer id="contato" className="mt-16 bg-footer text-on-footer">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-heading text-lg font-semibold">{tenant.name}</p>
          <p className="text-sm text-on-footer-muted">
            © {new Date().getFullYear()} — Todos os direitos reservados.
          </p>
        </div>
        {entries.length > 0 && (
          <ul className="flex flex-wrap gap-4 text-sm">
            {entries.map(([key, value]) => (
              <li key={key}>
                <a
                  href={normalizeSocial(key, value)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-on-footer-muted transition hover:text-on-footer"
                >
                  {SOCIAL_LABELS[key]}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </footer>
  );
}

function normalizeSocial(key: string, value: string): string {
  if (key === 'whatsapp') {
    const digits = value.replace(/\D/g, '');
    return digits ? `https://wa.me/${digits}` : value;
  }
  return value;
}
