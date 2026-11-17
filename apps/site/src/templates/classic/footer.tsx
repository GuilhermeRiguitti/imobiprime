import Link from 'next/link';
import type { SiteConfig, SocialLinks } from '@/lib/types';
import { Container } from '@/components/ui';
import { PROPERTY_TYPES } from '@/lib/property';
import { ArrowUpRight } from './parts';

const SOCIAL_LABELS: Record<keyof SocialLinks, string> = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  whatsapp: 'WhatsApp',
  youtube: 'YouTube',
  linkedin: 'LinkedIn',
  x: 'X',
  website: 'Site',
};

const label = 'text-[11px] font-medium uppercase tracking-[0.2em] text-on-footer-muted';
const link = 'text-on-footer-muted transition-colors hover:text-on-footer';

export function SiteFooter({ site }: { site: SiteConfig }) {
  const { tenant, branding } = site;
  const social = branding?.socialLinks ?? {};
  const entries = (Object.entries(social) as [keyof SocialLinks, string | undefined][]).filter(
    ([, v]) => !!v,
  ) as [keyof SocialLinks, string][];

  return (
    // A borda garante a separação mesmo quando a cor do footer colapsa na do
    // fundo — acontece no tema escuro, quando os dois escurecem para o mesmo tom.
    <footer className="border-t border-footer-line bg-footer text-on-footer">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-8 border-b border-footer-line py-14 sm:py-20">
          <div>
            <p className={label}>Vamos conversar</p>
            <Link
              href="/#contato"
              className="group mt-4 inline-flex items-center gap-4 font-heading text-[clamp(2.25rem,1.2rem+4.6vw,5.5rem)] font-medium leading-none tracking-[-0.04em]"
            >
              {tenant.name}
              <ArrowUpRight className="h-[0.6em] w-[0.6em] transition-transform duration-700 ease-expo group-hover:-translate-y-1 group-hover:translate-x-1" />
            </Link>
          </div>
          <p className="max-w-xs text-sm leading-relaxed text-on-footer-muted">
            Compra, venda e locação de imóveis. Fale com a nossa equipe e encontre a opção certa
            para você.
          </p>
        </div>

        <div className="grid gap-10 py-12 sm:grid-cols-3">
          <nav aria-label="Imóveis por tipo">
            <p className={label}>Imóveis</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              {PROPERTY_TYPES.map(([value, text]) => (
                <li key={value}>
                  <Link href={`/imoveis?type=${value}`} className={link}>
                    {text}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Finalidade">
            <p className={label}>Navegue</p>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link href="/imoveis?purpose=SALE" className={link}>
                  Comprar
                </Link>
              </li>
              <li>
                <Link href="/imoveis?purpose=RENT" className={link}>
                  Alugar
                </Link>
              </li>
              <li>
                <Link href="/imoveis" className={link}>
                  Todos os imóveis
                </Link>
              </li>
            </ul>
          </nav>

          <div>
            <p className={label}>Contato</p>
            {entries.length > 0 ? (
              <ul className="mt-4 space-y-2.5 text-sm">
                {entries.map(([key, value]) => (
                  <li key={key}>
                    <a
                      href={normalizeSocial(key, value)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`group inline-flex items-center gap-1.5 ${link}`}
                    >
                      {SOCIAL_LABELS[key]}
                      <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm">
                <Link href="/#contato" className={`underline ${link}`}>
                  Envie uma mensagem
                </Link>
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-footer-line py-6 text-xs text-on-footer-muted">
          <span>
            © {new Date().getFullYear()} {tenant.name} — Todos os direitos reservados.
          </span>
          {/* Canal do titular (LGPD Art. 18): obrigatório em todo template. */}
          <Link href="/privacidade" className="underline transition-colors hover:text-on-footer">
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
