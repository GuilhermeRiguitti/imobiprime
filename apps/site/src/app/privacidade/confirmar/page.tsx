import type { Metadata } from 'next';
import { ButtonLink, Container } from '@/components/ui';
import { ConfirmPrivacyForm } from '@/components/privacy-form';

export const metadata: Metadata = {
  title: 'Confirmar solicitação',
  robots: { index: false },
};

export default function ConfirmPrivacyPage({ searchParams }: { searchParams: { token?: string } }) {
  const token = typeof searchParams.token === 'string' ? searchParams.token : '';

  return (
    <Container className="max-w-xl py-12 text-center sm:py-16">
      <h1 className="font-heading text-title font-bold">Confirmar solicitação</h1>
      {token ? (
        <>
          <p className="mt-3 text-fg-muted">
            Confirme que foi você quem pediu. Só depois disso a imobiliária recebe o pedido.
          </p>
          <div className="mx-auto mt-8 max-w-sm">
            <ConfirmPrivacyForm token={token} />
          </div>
        </>
      ) : (
        <>
          <p className="mt-3 text-fg-muted">Link incompleto. Abra o link do e-mail novamente.</p>
          <ButtonLink href="/privacidade" className="mt-7">
            Fazer uma nova solicitação
          </ButtonLink>
        </>
      )}
    </Container>
  );
}
