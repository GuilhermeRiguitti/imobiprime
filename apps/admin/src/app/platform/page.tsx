'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { platformApi } from '@/lib/api/platform';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/hooks/use-session';
import { formatDateTime } from '@/lib/lead-labels';
import type { TenantStatus } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

const TENANT_STATUS_LABELS: Record<TenantStatus, string> = {
  PENDING: 'Pendente',
  ACTIVE: 'Ativa',
  PAST_DUE: 'Inadimplente',
  CANCELED: 'Cancelada',
  SUSPENDED: 'Suspensa',
};

const TENANT_STATUS_BADGE: Record<TenantStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  PAST_DUE: 'bg-orange-100 text-orange-800',
  CANCELED: 'bg-zinc-200 text-zinc-600',
  SUSPENDED: 'bg-red-100 text-red-800',
};

export default function PlatformPage() {
  const router = useRouter();
  const { data: session, isLoading: sessionLoading, error: sessionError } = useSession();

  const isPlatformAdmin = !!session?.user?.isPlatformAdmin;

  useEffect(() => {
    if (sessionLoading) return;
    if (sessionError instanceof ApiError && sessionError.isUnauthorized) {
      router.replace('/login');
      return;
    }
    if (session && !isPlatformAdmin) router.replace('/dashboard');
  }, [sessionLoading, sessionError, session, isPlatformAdmin, router]);

  const { data: metrics } = useQuery({
    queryKey: ['platform', 'metrics'],
    queryFn: () => platformApi.metrics(),
    enabled: isPlatformAdmin,
  });

  const { data: tenants, error } = useQuery({
    queryKey: ['platform', 'tenants'],
    queryFn: () => platformApi.tenants(),
    enabled: isPlatformAdmin,
  });

  if (sessionLoading || !isPlatformAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Carregando…
      </div>
    );
  }

  const activeTenants = metrics?.tenants.find((t) => t.status === 'ACTIVE')?.count ?? 0;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div>
            <h1 className="text-lg font-bold leading-tight">Plataforma ImobiMaster</h1>
            <p className="text-xs text-muted-foreground">
              Visão do operador · {session?.user?.email}
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">Voltar ao painel</Link>
          </Button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-6 px-6 py-6">
        {error instanceof ApiError && (
          <Alert variant="destructive">
            <AlertTitle>Erro ao carregar</AlertTitle>
            <AlertDescription>{error.message}</AlertDescription>
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-4">
          <Stat label="Imobiliárias ativas" value={activeTenants} />
          <Stat label="Assinaturas ativas" value={metrics?.activeSubscriptions} />
          <Stat
            label="MRR estimado"
            value={
              metrics
                ? metrics.estimatedMrr.toLocaleString('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                    maximumFractionDigits: 0,
                  })
                : undefined
            }
            hint={metrics?.estimatedMrr === 0 ? 'Configure monthlyAmount em PLAN_LIMITS' : undefined}
          />
          <Stat label="Leads (30 dias)" value={metrics?.leadsLast30d} />
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Imobiliárias {tenants ? `(${tenants.length})` : ''}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {!tenants ? (
              <p className="p-6 text-sm text-muted-foreground">Carregando…</p>
            ) : (
              <div className="divide-y">
                {tenants.map((t) => (
                  <div key={t.id} className="flex items-center gap-4 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-medium">{t.name}</p>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${TENANT_STATUS_BADGE[t.status]}`}
                        >
                          {TENANT_STATUS_LABELS[t.status]}
                        </span>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {t.slug} · desde {formatDateTime(t.createdAt)}
                        {t.subscription ? ` · assinatura ${t.subscription.status}` : ' · sem assinatura'}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-xs text-muted-foreground">
                      <p>{t.counts.properties} imóveis · {t.counts.members} membros</p>
                      <p>{t.counts.leads} leads</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
}: {
  label: string;
  value?: number | string;
  hint?: string;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <p className="text-2xl font-bold">{value ?? '—'}</p>
        <p className="text-sm text-muted-foreground">{label}</p>
        {hint && <p className="mt-1 text-xs text-amber-700">{hint}</p>}
      </CardContent>
    </Card>
  );
}
