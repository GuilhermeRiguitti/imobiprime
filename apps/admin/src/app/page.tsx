'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/hooks/use-session';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api-client';

/**
 * Roteamento de bootstrap pós-carga:
 *  - 401            → /login
 *  - tenant ativo   → /dashboard
 *  - 1 imobiliária  → seleciona automaticamente e entra
 *  - 2+             → /select-tenant
 *  - 0              → mensagem (conta sem vínculo)
 */
export default function HomePage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { data, error, isLoading } = useSession();

  const autoSelect = useMutation({
    mutationFn: (tenantId: string) => authApi.selectTenant(tenantId),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['session'] });
      router.replace('/dashboard');
    },
  });

  useEffect(() => {
    if (isLoading) return;
    if (error instanceof ApiError && error.isUnauthorized) {
      router.replace('/login');
      return;
    }
    if (!data) return;
    if (data.activeTenant) {
      router.replace('/dashboard');
      return;
    }
    if (data.memberships.length === 1 && !autoSelect.isPending) {
      autoSelect.mutate(data.memberships[0].tenantId);
      return;
    }
    if (data.memberships.length > 1) {
      router.replace('/select-tenant');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, error, data]);

  if (data && data.memberships.length === 0) {
    return (
      <Centered>
        Sua conta não está vinculada a nenhuma imobiliária. Fale com um administrador.
      </Centered>
    );
  }
  return <Centered>Carregando…</Centered>;
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6 text-center text-slate-500">
      {children}
    </div>
  );
}
