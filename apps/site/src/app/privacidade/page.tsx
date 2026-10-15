import type { Metadata } from 'next';
import { Container } from '@/components/ui';
import { PrivacyRequestForm } from '@/components/privacy-form';
import { getSite } from '@/lib/api';
import { getSiteHost } from '@/lib/host';

export const metadata: Metadata = {
  title: 'Seus dados (LGPD)',
  alternates: { canonical: '/privacidade' },
  robots: { index: false },
};

/** Canal do titular (LGPD Art. 18) — docs/09 §5, ADR-025. */
export default async function PrivacyPage() {
  const site = await getSite(getSiteHost());
  if (!site) return null; // o layout já mostra "site indisponível"

  return (
    <Container className="max-w-2xl py-12 sm:py-16">
      <h1 className="font-heading text-title font-bold">Seus dados pessoais</h1>
      <p className="mt-3 text-fg-muted">
        Pela Lei Geral de Proteção de Dados (LGPD), você pode pedir para saber, corrigir, receber
        uma cópia ou excluir os dados que <strong className="text-fg">{site.tenant.name}</strong>{' '}
        guarda sobre você, e também deixar de receber contato.
      </p>
      <p className="mt-2 text-sm text-fg-muted">
        Para proteger você, enviaremos um link de confirmação ao e-mail informado: o pedido só segue
        depois que você confirmar. A resposta vem em até 15 dias.
      </p>
      <div className="mt-8">
        <PrivacyRequestForm />
      </div>
    </Container>
  );
}
