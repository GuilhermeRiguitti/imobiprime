'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertiesApi } from '@/lib/api/properties';
import { ApiError } from '@/lib/api-client';
import { usePermissions } from '@/hooks/use-permissions';
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_STATUS_BADGE,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
  formatPrice,
} from '@/lib/property-labels';
import type { PropertyFilters, PropertyPurpose, PropertyStatus, PropertyType } from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const PAGE_SIZE = 20;

export default function PropertiesPage() {
  const qc = useQueryClient();
  const { can } = usePermissions();
  const [filters, setFilters] = useState<PropertyFilters>({});
  const [page, setPage] = useState(1);
  const [toRemove, setToRemove] = useState<{ id: string; title: string } | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['properties', filters, page],
    queryFn: () => propertiesApi.list(filters, page, PAGE_SIZE),
  });

  const remove = useMutation({
    mutationFn: (id: string) => propertiesApi.remove(id),
    onSuccess: async () => {
      setToRemove(null);
      await qc.invalidateQueries({ queryKey: ['properties'] });
    },
  });

  function patchFilter(patch: Partial<PropertyFilters>) {
    setPage(1);
    setFilters((f) => {
      const next = { ...f, ...patch };
      for (const k of Object.keys(next) as (keyof PropertyFilters)[]) {
        if (next[k] === undefined || next[k] === ('' as never)) delete next[k];
      }
      return next;
    });
  }

  const properties = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Imóveis</h2>
          <p className="text-sm text-muted-foreground">
            {meta ? `${meta.total} imóvel(is) cadastrado(s)` : 'Carregando…'}
          </p>
        </div>
        {can('property.create') && (
          <Button asChild>
            <Link href="/dashboard/properties/new">Novo imóvel</Link>
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label>Tipo</Label>
            <Select
              value={filters.type ?? ''}
              onChange={(e) => patchFilter({ type: (e.target.value || undefined) as PropertyType })}
            >
              <option value="">Todos</option>
              {(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map((t) => (
                <option key={t} value={t}>
                  {PROPERTY_TYPE_LABELS[t]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Finalidade</Label>
            <Select
              value={filters.purpose ?? ''}
              onChange={(e) =>
                patchFilter({ purpose: (e.target.value || undefined) as PropertyPurpose })
              }
            >
              <option value="">Todas</option>
              {(Object.keys(PROPERTY_PURPOSE_LABELS) as PropertyPurpose[]).map((p) => (
                <option key={p} value={p}>
                  {PROPERTY_PURPOSE_LABELS[p]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={filters.status ?? ''}
              onChange={(e) =>
                patchFilter({ status: (e.target.value || undefined) as PropertyStatus })
              }
            >
              <option value="">Todos</option>
              {(Object.keys(PROPERTY_STATUS_LABELS) as PropertyStatus[]).map((s) => (
                <option key={s} value={s}>
                  {PROPERTY_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Cidade</Label>
            <Input
              placeholder="Filtrar por cidade"
              defaultValue={filters.city ?? ''}
              onBlur={(e) => patchFilter({ city: e.target.value || undefined })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') patchFilter({ city: e.currentTarget.value || undefined });
              }}
            />
          </div>
        </CardContent>
      </Card>

      {error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      {remove.error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível remover</AlertTitle>
          <AlertDescription>{remove.error.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Carregando imóveis…</p>
          ) : properties.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm text-muted-foreground">
                Nenhum imóvel encontrado{Object.keys(filters).length > 0 ? ' com esses filtros' : ''}
                .
              </p>
              {can('property.create') && Object.keys(filters).length === 0 && (
                <Button asChild variant="outline" className="mt-4">
                  <Link href="/dashboard/properties/new">Cadastrar o primeiro</Link>
                </Button>
              )}
            </div>
          ) : (
            <div className="divide-y">
              {properties.map((p) => (
                <div key={p.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/properties/${p.id}`}
                        className="truncate font-medium hover:underline"
                      >
                        {p.title}
                      </Link>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${PROPERTY_STATUS_BADGE[p.status]}`}
                      >
                        {PROPERTY_STATUS_LABELS[p.status]}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {PROPERTY_TYPE_LABELS[p.type]} · {PROPERTY_PURPOSE_LABELS[p.purpose]}
                      {p.address?.city ? ` · ${p.address.city}${p.address.state ? `/${p.address.state}` : ''}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-sm font-semibold">
                    {formatPrice(p.price)}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/dashboard/properties/${p.id}`}>Editar</Link>
                    </Button>
                    {can('property.delete') && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        disabled={remove.isPending}
                        onClick={() => setToRemove({ id: p.id, title: p.title })}
                      >
                        Remover
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Anterior
          </Button>
          <span className="text-muted-foreground">
            Página {meta.page} de {meta.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Próxima
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={!!toRemove}
        title="Remover imóvel?"
        description={
          toRemove
            ? `"${toRemove.title}" sairá do site e do painel (soft delete — o suporte pode restaurar).`
            : undefined
        }
        confirmLabel="Remover"
        destructive
        pending={remove.isPending}
        onConfirm={() => toRemove && remove.mutate(toRemove.id)}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
