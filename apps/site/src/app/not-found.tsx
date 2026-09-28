import { ButtonLink, Container } from '@/components/ui';

export default function NotFound() {
  return (
    <Container className="flex flex-col items-center py-24 text-center">
      <p className="font-heading text-display font-bold text-brand-ink">404</p>
      <h1 className="mt-2 font-heading text-title font-bold">Página não encontrada</h1>
      <p className="mt-2 max-w-md text-fg-muted">
        O imóvel ou página que você procura não existe ou não está mais disponível.
      </p>
      <ButtonLink href="/imoveis" className="mt-7">
        Ver imóveis disponíveis
      </ButtonLink>
    </Container>
  );
}
