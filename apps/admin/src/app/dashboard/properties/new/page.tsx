'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { propertiesApi } from '@/lib/api/properties';
import { ApiError } from '@/lib/api-client';
import { usePermissions } from '@/hooks/use-permissions';
import { PropertyForm } from '@/components/properties/property-form';
import type { CreatePropertyInput } from '@/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export default function NewPropertyPage() {
  const router = useRouter();
  const qc = useQueryClient();
  const { can } = usePermissions();

  const create = useMutation({
    mutationFn: (payload: CreatePropertyInput) => propertiesApi.create(payload),
    onSuccess: async (created) => {
      await qc.invalidateQueries({ queryKey: ['properties'] });
      router.replace(`/dashboard/properties/${created.id}`);
    },
  });

  if (!can('property.create')) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Sem acesso</AlertTitle>
        <AlertDescription>Seu cargo não permite cadastrar imóveis.</AlertDescription>
      </Alert>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/properties" className="text-sm text-muted-foreground hover:underline">
          ← Voltar para imóveis
        </Link>
        <h2 className="mt-1 text-xl font-bold">Novo imóvel</h2>
      </div>

      <PropertyForm
        onSubmit={(payload) => create.mutate(payload)}
        pending={create.isPending}
        errorMessage={create.error instanceof ApiError ? create.error.message : undefined}
        submitLabel="Cadastrar imóvel"
      />
    </div>
  );
}
