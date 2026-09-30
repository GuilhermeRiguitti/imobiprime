import Link from 'next/link';
import type { SiteConfig, SocialLinks } from '@/lib/types';
import { Container } from '@/components/ui';
import { PROPERTY_TYPES } from '@/lib/property';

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
    // A borda garante a separação mesmo quando a cor do footer colapsa na do
    // fundo — acontece no tema escuro, quando os dois escurecem para o mesmo tom.
    <footer className="mt-20 border-t border-footer-line bg-footer text-on-footer">
      <Container>
        <div className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <p className="font-heading text-xl font-bold">{tenant.name}</p>
            <p className="mt-2 max-w-sm text-sm text-on-footer-muted">
              Compra, venda e locação de imóveis. Fale com a nossa equipe e encontre a opção certa
              para você.
            </p>
          </div>

          <nav aria-label="Imóveis por tipo">
            <p className="text-xs font-semibold uppercase tracking-wide text-on-footer-muted">
              Imóveis
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {PROPERTY_TYPES.map(([value, label]) => (
                <li key={value}>
                  <Link
                    href={`/imoveis?type=${value}`}
                    className="text-on-footer-muted transition hover:text-on-footer"
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-on-footer-muted">
              Contato
            </p>
            {entries.length > 0 ? (
              <ul className="mt-3 space-y-2 text-sm">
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
            ) : (
              <p className="mt-3 text-sm text-on-footer-muted">
                <Link href="/#contato" className="underline">
                  Envie uma mensagem
                </Link>
              </p>
            )}
          </div>
        </div>

        <div className="border-t border-footer-line py-6 text-sm text-on-footer-muted">
          © {new Date().getFullYear()} {tenant.name} — Todos os direitos reservados.
          {' · '}
          {/* Canal do titular (LGPD Art. 18): obrigatório em todo template. */}
          <Link href="/privacidade" className="underline transition hover:text-on-footer">
            Seus dados (LGPD)
          </Link>
        </div>
      </Container>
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
