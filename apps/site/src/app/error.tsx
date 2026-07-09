'use client';

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto flex max-w-6xl flex-col items-center px-4 py-24 text-center">
      <h1 className="text-xl font-semibold">Algo deu errado</h1>
      <p className="mt-1 text-sm text-black/50">
        Não conseguimos carregar esta página. Tente novamente em instantes.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="mt-6 rounded-[var(--brand-radius)] bg-[var(--brand-button)] px-4 py-2 text-sm font-semibold text-[var(--brand-button-text)] hover:opacity-90"
      >
        Tentar novamente
      </button>
    </div>
  );
}
