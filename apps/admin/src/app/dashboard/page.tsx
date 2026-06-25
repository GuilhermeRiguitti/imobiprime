'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/hooks/use-session';
import { usePermissions } from '@/hooks/use-permissions';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api-client';
import { ROLE_LABELS, type Permission } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Can } from '@/components/can';

export default function DashboardPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, error, isLoading } = useSession();
  const { role } = usePermissions();

  useEffect(() => {
    if (isLoading) return;
    if (error instanceof ApiError && error.isUnauthorized) {
      router.replace('/login');
      return;
    }
    if (data && !data.activeTenant) router.replace('/');
  }, [isLoading, error, data, router]);

  const logout = useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['session'] });
      router.replace('/login');
    },
  });

  if (isLoading || !data?.activeTenant) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Carregando…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{data.activeTenant.name}</h1>
          <p className="text-sm text-muted-foreground">
            {data.user?.email} · {role ? ROLE_LABELS[role] : '—'}
          </p>
        </div>
        <div className="flex gap-2">
          {data.memberships.length > 1 && (
            <Button variant="outline" onClick={() => router.push('/select-tenant')}>
              Trocar imobiliária
            </Button>
          )}
          <Button variant="ghost" onClick={() => logout.mutate()} disabled={logout.isPending}>
            Sair
          </Button>
        </div>
      </header>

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

      <Can
        permission="property.delete"
        fallback={
          <p className="text-xs text-muted-foreground">
            (Seu cargo não vê o botão de remover imóvel — e a API também bloquearia.)
          </p>
        }
      >
        <Button variant="destructive">Remover imóvel (visível só para quem pode)</Button>
      </Can>
    </div>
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
