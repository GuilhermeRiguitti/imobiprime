'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { metricsApi } from '@/lib/api/metrics';
import { ApiError } from '@/lib/api-client';
import { usePermissions } from '@/hooks/use-permissions';
import { LEAD_PIPELINE, LEAD_STATUS_LABELS, formatDateTime } from '@/lib/lead-labels';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import type { Permission } from '@/lib/permissions';

export default function DashboardPage() {
  const { data: metrics, error } = useQuery({
    queryKey: ['metrics'],
    queryFn: () => metricsApi.overview(),
  });

  const funnelTotal = Math.max(1, ...(metrics?.funnel.map((f) => f.count) ?? [1]));
  const sourceTotal = Math.max(1, ...(metrics?.sources.map((s) => s.count) ?? [1]));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Visão geral</h2>
        <p className="text-sm text-muted-foreground">Desempenho da sua vitrine e captação.</p>
      </div>

      {error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar métricas</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Imóveis ativos"
          value={metrics?.activeProperties}
          href="/dashboard/properties"
        />
        <StatCard label="Leads (total)" value={metrics?.totalLeads} href="/dashboard/leads" />
        <StatCard label="Leads (30 dias)" value={metrics?.leadsLast30d} href="/dashboard/leads" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Funil de leads</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {LEAD_PIPELINE.map((status) => {
              const count = metrics?.funnel.find((f) => f.status === status)?.count ?? 0;
              return (
                <div key={status} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-muted-foreground">
                    {LEAD_STATUS_LABELS[status]}
                  </span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all"
                      style={{ width: `${(count / funnelTotal) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-medium">{count}</span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Leads por origem</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {(metrics?.sources ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">Sem leads ainda.</p>
            ) : (
              metrics?.sources.map((s) => (
                <div key={s.source} className="flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 truncate text-muted-foreground">{s.source}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary/70 transition-all"
                      style={{ width: `${(s.count / sourceTotal) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-medium">{s.count}</span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Imóveis mais procurados</CardTitle>
          </CardHeader>
          <CardContent>
            {(metrics?.topProperties ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Nenhum lead vinculado a imóvel ainda.
              </p>
            ) : (
              <ol className="space-y-2 text-sm">
                {metrics?.topProperties.map((p, i) => (
                  <li key={p.propertyId ?? i} className="flex items-center justify-between gap-3">
                    {p.propertyId ? (
                      <Link
                        href={`/dashboard/properties/${p.propertyId}`}
                        className="truncate hover:underline"
                      >
                        {i + 1}. {p.title}
                      </Link>
                    ) : (
                      <span className="truncate">{i + 1}. {p.title}</span>
                    )}
                    <span className="shrink-0 font-medium">{p.leads} lead(s)</span>
                  </li>
                ))}
              </ol>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Últimos leads</CardTitle>
          </CardHeader>
          <CardContent>
            {(metrics?.recentLeads ?? []).length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Os leads captados no site aparecem aqui.
              </p>
            ) : (
              <ul className="space-y-2 text-sm">
                {metrics?.recentLeads.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-3">
                    <Link href={`/dashboard/leads/${l.id}`} className="truncate hover:underline">
                      {l.name}
                    </Link>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {LEAD_STATUS_LABELS[l.status]} · {formatDateTime(l.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">O que seu cargo permite</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
            <PermRow label="Gerenciar equipe" perm="team.manage" />
            <PermRow label="Billing / assinatura" perm="billing.manage" />
            <PermRow label="Domínios" perm="domains.manage" />
            <PermRow label="Editar marketing / SEO" perm="marketing.edit" />
            <PermRow label="Editar branding" perm="branding.edit" />
            <PermRow label="Criar / editar imóvel" perm="property.create" />
            <PermRow label="Remover imóvel" perm="property.delete" />
            <PermRow label="Gerenciar leads" perm="lead.manage" />
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ label, value, href }: { label: string; value?: number; href: string }) {
  return (
    <Link href={href}>
      <Card className="transition-colors hover:bg-accent/50">
        <CardContent className="pt-6">
          <p className="text-3xl font-bold">{value ?? '—'}</p>
          <p className="text-sm text-muted-foreground">{label}</p>
        </CardContent>
      </Card>
    </Link>
  );
}

function PermRow({ label, perm }: { label: string; perm: Permission }) {
  const { can } = usePermissions();
  const ok = can(perm);
  return (
    <li className={ok ? 'text-emerald-600' : 'text-muted-foreground'}>
      {ok ? '✓' : '✕'} {label}
    </li>
  );
}
