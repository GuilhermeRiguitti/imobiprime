'use client';

import { Button } from '@/components/ui/button';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <h1 className="text-xl font-semibold">Algo deu errado</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Não conseguimos carregar esta página. Tente novamente em instantes.
      </p>
      <Button className="mt-6" onClick={() => reset()}>
        Tentar novamente
      </Button>
    </div>
  );
}
