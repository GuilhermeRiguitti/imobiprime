import Link from 'next/link';
import type { Paginated, Property } from '@/lib/types';
import { ArrowLeft, ArrowRight, pad } from './parts';

/** Janela de páginas: primeira, última e vizinhas da atual; `null` vira reticência. */
function pageWindow(page: number, total: number): (number | null)[] {
  const keep = new Set([1, total, page - 1, page, page + 1].filter((n) => n >= 1 && n <= total));
  const sorted = [...keep].sort((a, b) => a - b);
  const out: (number | null)[] = [];
  sorted.forEach((n, i) => {
    if (i > 0 && n - sorted[i - 1] > 1) out.push(null);
    out.push(n);
  });
  return out;
}

const pill =
  'inline-flex h-10 min-w-10 items-center justify-center rounded-full border border-line px-3 text-xs font-medium tabular-nums transition-colors hover:border-fg';

export function Pagination({
  meta,
  hrefFor,
}: {
  meta: Paginated<Property>['meta'];
  hrefFor: (page: number) => string;
}) {
  if (meta.totalPages <= 1) return null;

  return (
    <nav
      aria-label="Paginação"
      className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6"
    >
      {meta.page > 1 ? (
        <Link href={hrefFor(meta.page - 1)} className={`${pill} gap-2 px-4`} rel="prev">
          <ArrowLeft className="h-3.5 w-3.5" />
          Anterior
        </Link>
      ) : (
        <span />
      )}

      <ol className="hidden items-center gap-1.5 sm:flex">
        {pageWindow(meta.page, meta.totalPages).map((n, i) =>
          n === null ? (
            <li key={`gap-${i}`} aria-hidden="true" className="px-1 text-fg-subtle">
              …
            </li>
          ) : (
            <li key={n}>
              {n === meta.page ? (
                <span aria-current="page" className={`${pill} border-fg bg-fg text-bg`}>
                  {pad(n)}
                </span>
              ) : (
                <Link href={hrefFor(n)} className={`${pill} text-fg-muted hover:text-fg`}>
                  {pad(n)}
                </Link>
              )}
            </li>
          ),
        )}
      </ol>
      <span className="text-xs tabular-nums text-fg-muted sm:hidden">
        {pad(meta.page)} / {pad(meta.totalPages)}
      </span>

      {meta.page < meta.totalPages ? (
        <Link href={hrefFor(meta.page + 1)} className={`${pill} gap-2 px-4`} rel="next">
          Próxima
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
