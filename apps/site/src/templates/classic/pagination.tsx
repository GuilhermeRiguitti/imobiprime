import Link from 'next/link';
import type { Paginated, Property } from '@/lib/types';

export function Pagination({
  meta,
  hrefFor,
}: {
  meta: Paginated<Property>['meta'];
  hrefFor: (page: number) => string;
}) {
  if (meta.totalPages <= 1) return null;

  const cls =
    'rounded-brand border border-line px-4 py-2 text-sm font-medium transition hover:bg-surface-muted';

  return (
    <nav aria-label="Paginação" className="flex items-center justify-between gap-4">
      {meta.page > 1 ? (
        <Link href={hrefFor(meta.page - 1)} className={cls} rel="prev">
          ← Anterior
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm text-fg-muted">
        Página {meta.page} de {meta.totalPages}
      </span>
      {meta.page < meta.totalPages ? (
        <Link href={hrefFor(meta.page + 1)} className={cls} rel="next">
          Próxima →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
