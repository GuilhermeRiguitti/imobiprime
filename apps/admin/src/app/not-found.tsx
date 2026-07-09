import Link from 'next/link';
import { Button } from '@/components/ui/button';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6 text-center">
      <p className="text-5xl font-bold text-primary">404</p>
      <h1 className="mt-2 text-xl font-semibold">Página não encontrada</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        O recurso que você procura não existe ou foi movido.
      </p>
      <Button asChild className="mt-6">
        <Link href="/dashboard">Ir para o painel</Link>
      </Button>
    </div>
  );
}
