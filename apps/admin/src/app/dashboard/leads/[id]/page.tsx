'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { leadsApi } from '@/lib/api/leads';
import { ApiError } from '@/lib/api-client';
import { usePermissions } from '@/hooks/use-permissions';
import { LEAD_PIPELINE, LEAD_STATUS_BADGE, LEAD_STATUS_LABELS, formatDateTime } from '@/lib/lead-labels';
import type { LeadStatus } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

export default function LeadDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = usePermissions();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const { data: lead, isLoading, error } = useQuery({
    queryKey: ['leads', id],
    queryFn: () => leadsApi.get(id),
  });

  const updateStatus = useMutation({
    mutationFn: (status: LeadStatus) => leadsApi.updateStatus(id, status),
    onSuccess: async (updated) => {
      qc.setQueryData(['leads', id], (old: typeof lead) => (old ? { ...old, ...updated } : updated));
      await qc.invalidateQueries({ queryKey: ['leads'] });
    },
  });

  const remove = useMutation({
    mutationFn: () => leadsApi.remove(id),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['leads'] });
      router.replace('/dashboard/leads');
    },
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando lead…</p>;

  if (error instanceof ApiError) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/leads" className="text-sm text-muted-foreground hover:underline">
          ← Voltar para leads
        </Link>
        <Alert variant="destructive">
          <AlertTitle>{error.status === 404 ? 'Lead não encontrado' : 'Erro ao carregar'}</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!lead) return null;

  const utmEntries = lead.utm ? Object.entries(lead.utm) : [];

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link href="/dashboard/leads" className="text-sm text-muted-foreground hover:underline">
            ← Voltar para leads
          </Link>
          <div className="mt-1 flex items-center gap-2">
            <h2 className="text-xl font-bold">{lead.name}</h2>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${LEAD_STATUS_BADGE[lead.status]}`}
            >
              {LEAD_STATUS_LABELS[lead.status]}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Recebido em {formatDateTime(lead.createdAt)}
            {lead.source ? ` · via ${lead.source}` : ''}
          </p>
        </div>
        {can('lead.delete') && (
          <Button
            variant="outline"
            size="sm"
            className="text-destructive hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            Remover
          </Button>
        )}
      </div>

      {(updateStatus.error ?? remove.error) instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível salvar</AlertTitle>
          <AlertDescription>{((updateStatus.error ?? remove.error) as ApiError).message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Contato e mensagem</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">E-mail</p>
                {lead.email ? (
                  <a href={`mailto:${lead.email}`} className="text-primary hover:underline">
                    {lead.email}
                  </a>
                ) : (
                  <p className="text-muted-foreground">—</p>
                )}
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Telefone</p>
                {lead.phone ? (
                  <a
                    href={`https://wa.me/${lead.phone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline"
                  >
                    {lead.phone} (WhatsApp)
                  </a>
                ) : (
                  <p className="text-muted-foreground">—</p>
                )}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-muted-foreground">Mensagem</p>
              <p className="whitespace-pre-wrap">{lead.message || '—'}</p>
            </div>

            {lead.property && (
              <div>
                <p className="text-xs font-medium text-muted-foreground">Imóvel de interesse</p>
                {lead.propertyId ? (
                  <Link href={`/dashboard/properties/${lead.propertyId}`} className="text-primary hover:underline">
                    {lead.property.title}
                  </Link>
                ) : (
                  <p>{lead.property.title}</p>
                )}
              </div>
            )}

            <p className="text-xs text-muted-foreground">
              Consentimento LGPD: {lead.consent ? 'concedido no envio do formulário' : 'não registrado'}
            </p>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pipeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1.5">
              <Label htmlFor="lead-status-select">Status do lead</Label>
              <Select
                id="lead-status-select"
                value={lead.status}
                disabled={!can('lead.manage') || updateStatus.isPending}
                onChange={(e) => updateStatus.mutate(e.target.value as LeadStatus)}
              >
                {LEAD_PIPELINE.map((s) => (
                  <option key={s} value={s}>
                    {LEAD_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
              {!can('lead.manage') && (
                <p className="text-xs text-muted-foreground">Seu cargo não altera o pipeline.</p>
              )}
            </CardContent>
          </Card>

          {utmEntries.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Origem (UTM)</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1 text-sm">
                {utmEntries.map(([k, v]) => (
                  <p key={k} className="break-all">
                    <span className="text-xs font-medium text-muted-foreground">{k}:</span> {v}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Remover lead?"
        description={`O lead "${lead.name}" será removido (soft delete, LGPD).`}
        confirmLabel="Remover"
        destructive
        pending={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
