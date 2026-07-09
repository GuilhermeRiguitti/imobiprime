export default function Loading() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12" aria-busy="true">
      <div className="h-8 w-48 animate-pulse rounded-[var(--brand-radius)] bg-black/10" />
      <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-[var(--brand-radius)] border border-black/5">
            <div className="aspect-[4/3] animate-pulse bg-black/10" />
            <div className="space-y-2 p-4">
              <div className="h-4 w-3/4 animate-pulse rounded bg-black/10" />
              <div className="h-4 w-1/2 animate-pulse rounded bg-black/10" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
