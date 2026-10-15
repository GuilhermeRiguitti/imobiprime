'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { privacyApi, PRIVACY_STATUS_LABELS, PRIVACY_TYPE_LABELS } from '@/lib/api/privacy';
import { ApiError } from '@/lib/api-client';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const DAY_MS = 24 * 60 * 60 * 1000;

function dueLabel(dueAt: string | null) {
  if (!dueAt) return '—';
  const days = Math.ceil((new Date(dueAt).getTime() - Date.now()) / DAY_MS);
  if (days < 0) return `vencido há ${-days}d`;
  if (days === 0) return 'vence hoje';
  return `${days}d restantes`;
}

export default function PrivacyRequestsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['privacy-requests'],
    queryFn: () => privacyApi.list(),
  });

  const open = (data ?? []).filter((r) => r.status === 'OPEN');
  const overdue = open.filter((r) => r.dueAt && new Date(r.dueAt).getTime() < Date.now());

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">LGPD — pedidos de titulares</h2>
        <p className="text-sm text-muted-foreground">
          Pedidos feitos pelo link “Seus dados (LGPD)” do site e confirmados por e-mail. Como
          controladora dos dados dos leads, a imobiliária responde em até 15 dias.
        </p>
      </div>

      {overdue.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>
            {overdue.length} pedido{overdue.length > 1 ? 's' : ''} com prazo vencido
          </AlertTitle>
          <AlertDescription>Responda o quanto antes — o prazo legal já passou.</AlertDescription>
        </Alert>
      )}
      {error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
          ) : (data ?? []).length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">Nenhum pedido de titular até agora.</p>
          ) : (
            <div className="divide-y">
              {data!.map((r) => (
                <Link
                  key={r.id}
                  href={`/dashboard/privacy/${r.id}`}
                  className="flex items-center gap-4 px-4 py-3 text-sm hover:bg-accent"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{PRIVACY_TYPE_LABELS[r.type]}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {r.email.startsWith('anon:') ? 'titular anonimizado' : r.email}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {r.status === 'OPEN' ? dueLabel(r.dueAt) : ''}
                  </span>
                  <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">
                    {PRIVACY_STATUS_LABELS[r.status]}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
