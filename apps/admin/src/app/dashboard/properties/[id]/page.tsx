'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { propertiesApi } from '@/lib/api/properties';
import { ApiError } from '@/lib/api-client';
import { usePermissions } from '@/hooks/use-permissions';
import { PropertyForm } from '@/components/properties/property-form';
import { PropertyMediaGallery } from '@/components/properties/property-media-gallery';
import { PROPERTY_STATUS_BADGE, PROPERTY_STATUS_LABELS } from '@/lib/property-labels';
import type { UpdatePropertyInput } from '@/types';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

// Next 14: `params` é objeto síncrono (Promise + React.use() é padrão do Next 15).
export default function EditPropertyPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const qc = useQueryClient();
  const { can } = usePermissions();
  const [saved, setSaved] = useState(false);

  const { data: property, isLoading, error } = useQuery({
    queryKey: ['properties', id],
    queryFn: () => propertiesApi.get(id),
  });

  const update = useMutation({
    mutationFn: (payload: UpdatePropertyInput) => propertiesApi.update(id, payload),
    onSuccess: async (updated) => {
      qc.setQueryData(['properties', id], updated);
      await qc.invalidateQueries({ queryKey: ['properties'] });
      setSaved(true);
    },
  });

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando imóvel…</p>;
  }

  if (error instanceof ApiError) {
    return (
      <div className="space-y-4">
        <Link href="/dashboard/properties" className="text-sm text-muted-foreground hover:underline">
          ← Voltar para imóveis
        </Link>
        <Alert variant="destructive">
          <AlertTitle>{error.status === 404 ? 'Imóvel não encontrado' : 'Erro ao carregar'}</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!property) return null;

  const readOnly = !can('property.edit');

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/properties" className="text-sm text-muted-foreground hover:underline">
          ← Voltar para imóveis
        </Link>
        <div className="mt-1 flex items-center gap-2">
          <h2 className="text-xl font-bold">{property.title}</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-medium ${PROPERTY_STATUS_BADGE[property.status]}`}
          >
            {PROPERTY_STATUS_LABELS[property.status]}
          </span>
        </div>
      </div>

      {readOnly && (
        <Alert>
          <AlertTitle>Somente leitura</AlertTitle>
          <AlertDescription>Seu cargo não permite editar este imóvel.</AlertDescription>
        </Alert>
      )}

      {saved && !update.isPending && (
        <Alert>
          <AlertTitle>Salvo!</AlertTitle>
          <AlertDescription>As alterações foram salvas com sucesso.</AlertDescription>
        </Alert>
      )}

      <PropertyMediaGallery
        propertyId={property.id}
        media={property.media}
        disabled={readOnly}
      />

      <fieldset disabled={readOnly} className="contents">
        <PropertyForm
          key={property.updatedAt}
          property={property}
          showStatus
          onSubmit={(payload, status) => {
            setSaved(false);
            update.mutate({ ...payload, status });
          }}
          pending={update.isPending}
          errorMessage={update.error instanceof ApiError ? update.error.message : undefined}
          submitLabel="Salvar alterações"
        />
      </fieldset>
    </div>
  );
}
