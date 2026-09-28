'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { billingApi } from '@/lib/api/billing';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/hooks/use-session';
import { usePermissions } from '@/hooks/use-permissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

const STATUS_LABELS: Record<string, string> = {
  active: 'Ativa',
  trialing: 'Período de teste',
  past_due: 'Pagamento pendente',
  unpaid: 'Não paga',
  canceled: 'Cancelada',
  incomplete: 'Incompleta',
};

function formatDate(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString('pt-BR') : '—';
}

export default function BillingPage() {
  const { data: session } = useSession();
  const { can } = usePermissions();
  // Só ADMIN vê/gerencia a assinatura (a API responde 403 aos demais). Com a
  // carência vencida o layout manda todo mundo para cá (ADR-024), então quem
  // não é ADMIN precisa de uma explicação, não de um erro.
  const canManage = can('billing.manage');

  const {
    data: subscription,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['subscription'],
    queryFn: () => billingApi.getSubscription(),
    retry: false,
    enabled: canManage,
  });

  const portal = useMutation({
    mutationFn: () => billingApi.createPortalSession(window.location.href),
    onSuccess: ({ url }) => {
      window.location.assign(url);
    },
  });

  const noSubscription = error instanceof ApiError && error.status === 404;
  const isPastDue = subscription?.status === 'past_due' || subscription?.status === 'unpaid';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Assinatura</h2>
        <p className="text-sm text-muted-foreground">
          Plano da imobiliária {session?.activeTenant?.name ?? ''} — pagamentos processados pela
          Stripe.
        </p>
      </div>

      {!canManage && (
        <Alert>
          <AlertTitle>Assinatura gerenciada pelo administrador</AlertTitle>
          <AlertDescription>
            Só o administrador da imobiliária pode ver e regularizar a assinatura.
          </AlertDescription>
        </Alert>
      )}

      {error instanceof ApiError && !noSubscription && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      {portal.error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível abrir o portal</AlertTitle>
          <AlertDescription>{portal.error.message}</AlertDescription>
        </Alert>
      )}

      {isPastDue && (
        <Alert variant="destructive">
          <AlertTitle>Pagamento pendente</AlertTitle>
          <AlertDescription>
            Atualize a forma de pagamento no portal da Stripe para evitar a suspensão do site.
          </AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Carregando assinatura…</p>
      ) : noSubscription ? (
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Nenhuma assinatura vinculada a esta imobiliária (ambiente de desenvolvimento ou conta
            provisionada manualmente).
          </CardContent>
        </Card>
      ) : subscription ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Detalhes do plano</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Status</p>
                <p className="font-medium">
                  {STATUS_LABELS[subscription.status] ?? subscription.status}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Período atual</p>
                <p>
                  {formatDate(subscription.currentPeriodStart)} –{' '}
                  {formatDate(subscription.currentPeriodEnd)}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Renovação</p>
                <p>
                  {subscription.cancelAtPeriodEnd
                    ? 'Cancela ao fim do período'
                    : 'Renova automaticamente'}
                </p>
              </div>
            </div>

            <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
              <UsageBar
                label="Imóveis"
                used={subscription.usage.properties}
                max={subscription.limits.maxProperties}
              />
              <UsageBar
                label="Usuários"
                used={subscription.usage.users}
                max={subscription.limits.maxUsers}
              />
            </div>

            <div className="border-t pt-4">
              <Button onClick={() => portal.mutate()} disabled={portal.isPending}>
                {portal.isPending ? 'Abrindo…' : 'Gerenciar assinatura (Stripe)'}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">
                Troque de plano, atualize cartão, baixe faturas ou cancele — tudo no portal seguro
                da Stripe.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

/** Consumo do plano (quota) com barra de progresso. */
function UsageBar({ label, used, max }: { label: string; used: number; max: number }) {
  const pct = Math.min(100, Math.round((used / Math.max(1, max)) * 100));
  const nearLimit = pct >= 90;
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-muted-foreground">{label}</span>
        <span className={nearLimit ? 'font-medium text-destructive' : 'text-muted-foreground'}>
          {used} / {max}
        </span>
      </div>
      <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${nearLimit ? 'bg-destructive' : 'bg-primary'}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
