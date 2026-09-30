'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { privacyApi, PRIVACY_STATUS_LABELS, PRIVACY_TYPE_LABELS } from '@/lib/api/privacy';
import { ApiError } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR') : '—');

/** O que o ADMIN deve fazer em cada tipo — a UI guia, a decisão é do controlador. */
const GUIDANCE: Record<string, string> = {
  ACCESS: 'Baixe os dados abaixo e envie ao titular por e-mail. Depois, marque como atendido.',
  PORTABILITY: 'Baixe os dados (JSON) e envie ao titular. Depois, marque como atendido.',
  CORRECTION: 'Corrija os dados do lead abaixo conforme o pedido e depois marque como atendido.',
  DELETION: 'Anonimize os dados do titular. Isso encerra o pedido automaticamente.',
  CONSENT_REVOCATION:
    'Anonimize para parar qualquer contato, ou recuse com motivo se houver outra base legal.',
};

export default function PrivacyRequestPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const qc = useQueryClient();
  const [note, setNote] = useState('');
  const [confirmAnon, setConfirmAnon] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['privacy-requests', id],
    queryFn: () => privacyApi.get(id),
  });

  const refresh = () => qc.invalidateQueries({ queryKey: ['privacy-requests'] });

  const exportData = useMutation({
    mutationFn: () => privacyApi.export(id),
    onSuccess: (json) => {
      const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dados-titular-${id}.json`;
      a.click();
      URL.revokeObjectURL(url);
    },
  });
  const anonymize = useMutation({
    mutationFn: () => privacyApi.anonymize(id),
    onSuccess: async () => {
      setConfirmAnon(false);
      await refresh();
    },
  });
  const resolve = useMutation({
    mutationFn: (status: 'COMPLETED' | 'REJECTED') => privacyApi.resolve(id, status, note),
    onSuccess: refresh,
  });

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando…</p>;
  if (error instanceof ApiError || !data) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Não foi possível abrir</AlertTitle>
        <AlertDescription>{error instanceof ApiError ? error.message : '—'}</AlertDescription>
      </Alert>
    );
  }

  const { request, data: subject } = data;
  const isOpen = request.status === 'OPEN';
  const mutationError = [exportData.error, anonymize.error, resolve.error].find(
    (e) => e instanceof ApiError,
  ) as ApiError | undefined;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/privacy" className="text-sm text-muted-foreground hover:underline">
          ← Pedidos
        </Link>
        <h2 className="mt-1 text-xl font-bold">{PRIVACY_TYPE_LABELS[request.type]}</h2>
        <p className="text-sm text-muted-foreground">
          {PRIVACY_STATUS_LABELS[request.status]} · confirmado em {fmt(request.verifiedAt)}
          {isOpen && ` · responder até ${fmt(request.dueAt)}`}
        </p>
      </div>

      {mutationError && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível concluir</AlertTitle>
          <AlertDescription>{mutationError.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Titular</CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm">
          <p>
            <span className="text-muted-foreground">E-mail:</span>{' '}
            {request.email.startsWith('anon:') ? 'titular anonimizado' : request.email}
          </p>
          {request.name && (
            <p>
              <span className="text-muted-foreground">Nome informado:</span> {request.name}
            </p>
          )}
          {request.details && (
            <p className="whitespace-pre-wrap">
              <span className="text-muted-foreground">Detalhes:</span> {request.details}
            </p>
          )}
          {request.resolutionNote && (
            <p>
              <span className="text-muted-foreground">Encerramento:</span> {request.resolutionNote}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Dados guardados ({subject.leads.length} lead{subject.leads.length === 1 ? '' : 's'},{' '}
            {subject.consents.length} consentimento{subject.consents.length === 1 ? '' : 's'})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {subject.leads.length === 0 ? (
            <p className="text-muted-foreground">
              Nenhum lead com este e-mail. Responda ao titular informando que não há dados.
            </p>
          ) : (
            subject.leads.map((l) => (
              <div key={l.id} className="rounded-md border p-3">
                <p className="font-medium">
                  {l.name} · {fmt(l.createdAt)}
                </p>
                <p className="text-muted-foreground">
                  {[l.email, l.phone, l.property?.title].filter(Boolean).join(' · ')}
                </p>
                {l.message && <p className="mt-1 whitespace-pre-wrap">{l.message}</p>}
                {isOpen && request.type === 'CORRECTION' && (
                  <CorrectLeadForm
                    requestId={id}
                    lead={l}
                    onSaved={() => qc.invalidateQueries({ queryKey: ['privacy-requests', id] })}
                  />
                )}
              </div>
            ))
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportData.mutate()}
            disabled={exportData.isPending}
          >
            Baixar dados (JSON)
          </Button>
        </CardContent>
      </Card>

      {isOpen && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Responder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <p className="text-muted-foreground">{GUIDANCE[request.type]}</p>
            <div className="space-y-1.5">
              <Label htmlFor="note">Observação (obrigatória para recusar)</Label>
              <textarea
                id="note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="destructive" onClick={() => setConfirmAnon(true)}>
                Anonimizar dados
              </Button>
              <Button
                variant="outline"
                onClick={() => resolve.mutate('COMPLETED')}
                disabled={resolve.isPending}
              >
                Marcar como atendido
              </Button>
              <Button
                variant="ghost"
                onClick={() => resolve.mutate('REJECTED')}
                disabled={resolve.isPending || !note.trim()}
              >
                Recusar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={confirmAnon}
        title="Anonimizar os dados deste titular?"
        description="Nome, e-mail, telefone e mensagem dos leads dele serão apagados de forma irreversível. Os leads continuam nas métricas como “Titular anonimizado”."
        confirmLabel="Anonimizar"
        destructive
        pending={anonymize.isPending}
        onConfirm={() => anonymize.mutate()}
        onCancel={() => setConfirmAnon(false)}
      />
    </div>
  );
}

function CorrectLeadForm({
  requestId,
  lead,
  onSaved,
}: {
  requestId: string;
  lead: { id: string; name: string; email: string | null; phone: string | null };
  onSaved: () => void;
}) {
  const [name, setName] = useState(lead.name);
  const [email, setEmail] = useState(lead.email ?? '');
  const [phone, setPhone] = useState(lead.phone ?? '');

  const save = useMutation({
    mutationFn: () =>
      privacyApi.correctLead(requestId, lead.id, {
        ...(name !== lead.name && { name }),
        ...(email !== (lead.email ?? '') && { email }),
        ...(phone !== (lead.phone ?? '') && { phone }),
      }),
    onSuccess: onSaved,
  });
  const changed =
    name !== lead.name || email !== (lead.email ?? '') || phone !== (lead.phone ?? '');
  const input = 'w-full rounded-md border bg-background px-2 py-1.5 text-sm';

  return (
    <form
      className="mt-3 grid gap-2 sm:grid-cols-3"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate();
      }}
    >
      <input
        aria-label="Nome"
        className={input}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <input
        aria-label="E-mail"
        className={input}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
      />
      <input
        aria-label="Telefone"
        className={input}
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
      />
      <div className="flex items-center gap-2 sm:col-span-3">
        <Button type="submit" size="sm" disabled={!changed || save.isPending}>
          {save.isPending ? 'Salvando…' : 'Salvar correção'}
        </Button>
        {save.error instanceof ApiError && (
          <span className="text-xs text-destructive">{save.error.message}</span>
        )}
        {save.isSuccess && !changed && (
          <span className="text-xs text-muted-foreground">Corrigido.</span>
        )}
      </div>
    </form>
  );
}
