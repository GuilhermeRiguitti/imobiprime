'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { leadsApi } from '@/lib/api/leads';
import { ApiError } from '@/lib/api-client';
import { LEAD_PIPELINE, LEAD_STATUS_BADGE, LEAD_STATUS_LABELS, formatDateTime } from '@/lib/lead-labels';
import type { LeadFilters, LeadStatus } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

const PAGE_SIZE = 20;

export default function LeadsPage() {
  const [filters, setFilters] = useState<LeadFilters>({});
  const [page, setPage] = useState(1);

  const { data, isLoading, error } = useQuery({
    queryKey: ['leads', filters, page],
    queryFn: () => leadsApi.list(filters, page, PAGE_SIZE),
  });

  function patchFilter(patch: Partial<LeadFilters>) {
    setPage(1);
    setFilters((f) => {
      const next = { ...f, ...patch };
      for (const k of Object.keys(next) as (keyof LeadFilters)[]) {
        if (next[k] === undefined || next[k] === ('' as never)) delete next[k];
      }
      return next;
    });
  }

  const leads = data?.data ?? [];
  const meta = data?.meta;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Leads</h2>
        <p className="text-sm text-muted-foreground">
          {meta ? `${meta.total} lead(s) captado(s)` : 'Carregando…'}
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="lead-status">Status</Label>
            <Select
              id="lead-status"
              value={filters.status ?? ''}
              onChange={(e) => patchFilter({ status: (e.target.value || undefined) as LeadStatus })}
            >
              <option value="">Todos</option>
              {LEAD_PIPELINE.map((s) => (
                <option key={s} value={s}>
                  {LEAD_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-source">Origem</Label>
            <Input
              id="lead-source"
              placeholder="Ex.: site, instagram"
              defaultValue={filters.source ?? ''}
              onBlur={(e) => patchFilter({ source: e.target.value || undefined })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') patchFilter({ source: e.currentTarget.value || undefined });
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lead-q">Buscar</Label>
            <Input
              id="lead-q"
              placeholder="Nome, e-mail ou telefone"
              defaultValue={filters.q ?? ''}
              onBlur={(e) => patchFilter({ q: e.target.value || undefined })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') patchFilter({ q: e.currentTarget.value || undefined });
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

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Carregando leads…</p>
          ) : leads.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              Nenhum lead encontrado{Object.keys(filters).length > 0 ? ' com esses filtros' : ''}.
              <p className="mt-1">
                Os leads captados pelo formulário do seu site aparecem aqui automaticamente.
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {leads.map((lead) => (
                <div key={lead.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Link
                        href={`/dashboard/leads/${lead.id}`}
                        className="truncate font-medium hover:underline"
                      >
                        {lead.name}
                      </Link>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${LEAD_STATUS_BADGE[lead.status]}`}
                      >
                        {LEAD_STATUS_LABELS[lead.status]}
                      </span>
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {[lead.email, lead.phone].filter(Boolean).join(' · ') || 'Sem contato informado'}
                      {lead.property ? ` · Interesse: ${lead.property.title}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0 text-right text-xs text-muted-foreground">
                    {formatDateTime(lead.createdAt)}
                    {lead.source ? <p>via {lead.source}</p> : null}
                  </div>
                  <Button asChild variant="ghost" size="sm" className="shrink-0">
                    <Link href={`/dashboard/leads/${lead.id}`}>Abrir</Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between text-sm">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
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
    </div>
  );
}
