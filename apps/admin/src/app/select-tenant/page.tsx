'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/hooks/use-session';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api-client';
import { ROLE_LABELS } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

export default function SelectTenantPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, error, isLoading } = useSession();

  useEffect(() => {
    if (error instanceof ApiError && error.isUnauthorized) router.replace('/login');
  }, [error, router]);

  const select = useMutation({
    mutationFn: (tenantId: string) => authApi.selectTenant(tenantId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['session'] });
      router.replace('/dashboard');
    },
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Carregando…
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <div>
        <h1 className="text-xl font-bold">Escolha a imobiliária</h1>
        <p className="text-sm text-muted-foreground">Você tem acesso a mais de uma.</p>
      </div>
      <div className="space-y-2">
        {data?.memberships.map((m) => (
          <Card key={m.tenantId}>
            <CardContent className="flex items-center justify-between gap-4 p-4">
              <div>
                <p className="font-semibold">{m.name}</p>
                <p className="text-xs text-muted-foreground">
                  {m.slug} · {ROLE_LABELS[m.role]}
                </p>
              </div>
              <Button onClick={() => select.mutate(m.tenantId)} disabled={select.isPending}>
                Entrar
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
