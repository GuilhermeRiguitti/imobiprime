import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-24 text-center">
      <p className="text-5xl font-bold text-[var(--brand-primary)]">404</p>
      <h1 className="mt-2 text-xl font-semibold">Página não encontrada</h1>
      <p className="mt-1 text-sm text-black/50">
        O imóvel ou página que você procura não existe ou não está mais disponível.
      </p>
      <Link
        href="/imoveis"
        className="mt-6 rounded-[var(--brand-radius)] bg-[var(--brand-button)] px-4 py-2 text-sm font-semibold text-[var(--brand-button-text)] hover:opacity-90"
      >
        Ver imóveis disponíveis
      </Link>
    </div>
  );
}
