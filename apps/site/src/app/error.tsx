'use client';

import { Button, Container } from '@/components/ui';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <Container className="flex flex-col items-center py-24 text-center">
      <h1 className="font-heading text-title font-bold">Algo deu errado</h1>
      <p className="mt-2 max-w-md text-fg-muted">
        Não conseguimos carregar esta página. Tente novamente em instantes.
      </p>
      <Button type="button" onClick={() => reset()} className="mt-7">
        Tentar novamente
      </Button>
    </Container>
  );
}
