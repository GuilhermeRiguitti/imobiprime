'use client';

import { useForm, useController, type FieldError } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { propertySchema, type PropertyFormValues } from '@/lib/yup-schemas';
import {
  PROPERTY_PURPOSE_LABELS,
  PROPERTY_STATUS_LABELS,
  PROPERTY_TYPE_LABELS,
} from '@/lib/property-labels';
import type {
  CreatePropertyInput,
  Property,
  PropertyPurpose,
  PropertyStatus,
  PropertyType,
} from '@/types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { MaskedInput } from '@/components/ui/masked-input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

function toFormValues(property?: Property): PropertyFormValues {
  const a = property?.address ?? null;
  return {
    title: property?.title ?? '',
    description: property?.description ?? '',
    type: (property?.type ?? 'HOUSE') as PropertyFormValues['type'],
    purpose: (property?.purpose ?? 'SALE') as PropertyFormValues['purpose'],
    status: (property?.status ?? 'ACTIVE') as PropertyFormValues['status'],
    price: property?.price != null && property.price !== '' ? Number(property.price) : undefined,
    bedrooms: property?.bedrooms ?? undefined,
    bathrooms: property?.bathrooms ?? undefined,
    areaM2: property?.areaM2 ?? undefined,
    zipCode: a?.zipCode ?? '',
    street: a?.street ?? '',
    number: a?.number ?? '',
    complement: a?.complement ?? '',
    neighborhood: a?.neighborhood ?? '',
    city: a?.city ?? '',
    state: a?.state ?? '',
  } as PropertyFormValues;
}

/** Reagrupa os campos achatados em CreatePropertyInput (endereço só se houver cidade). */
function toPayload(v: PropertyFormValues): CreatePropertyInput {
  const trimmed = (s?: string) => (s && s.trim() ? s.trim() : undefined);
  const address = v.city?.trim()
    ? {
        zipCode: trimmed(v.zipCode),
        street: trimmed(v.street),
        number: trimmed(v.number),
        complement: trimmed(v.complement),
        neighborhood: trimmed(v.neighborhood),
        city: v.city.trim(),
        state: v.state.trim().toUpperCase(),
      }
    : undefined;

  return {
    title: v.title.trim(),
    description: trimmed(v.description),
    type: v.type as PropertyType,
    purpose: v.purpose as PropertyPurpose,
    price: v.price,
    bedrooms: v.bedrooms,
    bathrooms: v.bathrooms,
    areaM2: v.areaM2,
    address,
  };
}

export function PropertyForm({
  property,
  onSubmit,
  pending,
  errorMessage,
  submitLabel,
  showStatus = false,
}: {
  property?: Property;
  onSubmit: (payload: CreatePropertyInput, status?: PropertyStatus) => void;
  pending: boolean;
  errorMessage?: string;
  submitLabel: string;
  /** Exibe o seletor de status (faz sentido só na edição; criação nasce ACTIVE). */
  showStatus?: boolean;
}) {
  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<PropertyFormValues>({
    resolver: yupResolver(propertySchema),
    defaultValues: toFormValues(property),
  });

  const zipCode = useController({ name: 'zipCode', control });

  return (
    <form
      onSubmit={handleSubmit((v) =>
        onSubmit(toPayload(v), showStatus ? (v.status as PropertyStatus) : undefined),
      )}
      className="space-y-6"
    >
      {errorMessage && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível salvar</AlertTitle>
          <AlertDescription>{errorMessage}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Informações principais</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Field label="Título" error={errors.title}>
            <Input placeholder="Ex.: Apartamento 3 quartos no Centro" {...register('title')} />
          </Field>

          <Field label="Descrição" error={errors.description}>
            <textarea
              rows={4}
              placeholder="Detalhes do imóvel, diferenciais, localização…"
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              {...register('description')}
            />
          </Field>

          <div className={`grid gap-4 sm:grid-cols-2 ${showStatus ? 'lg:grid-cols-3' : ''}`}>
            <Field label="Tipo" error={errors.type}>
              <Select {...register('type')}>
                {(Object.keys(PROPERTY_TYPE_LABELS) as PropertyType[]).map((t) => (
                  <option key={t} value={t}>
                    {PROPERTY_TYPE_LABELS[t]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Finalidade" error={errors.purpose}>
              <Select {...register('purpose')}>
                {(Object.keys(PROPERTY_PURPOSE_LABELS) as PropertyPurpose[]).map((p) => (
                  <option key={p} value={p}>
                    {PROPERTY_PURPOSE_LABELS[p]}
                  </option>
                ))}
              </Select>
            </Field>
            {showStatus && (
              <Field label="Status" error={errors.status}>
                <Select {...register('status')}>
                  {(Object.keys(PROPERTY_STATUS_LABELS) as PropertyStatus[]).map((s) => (
                    <option key={s} value={s}>
                      {PROPERTY_STATUS_LABELS[s]}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Preço (R$)" error={errors.price}>
              <Input type="number" step="0.01" min="0" placeholder="350000" {...register('price')} />
            </Field>
            <Field label="Área (m²)" error={errors.areaM2}>
              <Input type="number" step="0.01" min="0" placeholder="85" {...register('areaM2')} />
            </Field>
            <Field label="Quartos" error={errors.bedrooms}>
              <Input type="number" min="0" placeholder="3" {...register('bedrooms')} />
            </Field>
            <Field label="Banheiros" error={errors.bathrooms}>
              <Input type="number" min="0" placeholder="2" {...register('bathrooms')} />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Endereço</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="CEP" error={errors.zipCode}>
              <MaskedInput
                mask="00000-000"
                placeholder="00000-000"
                value={zipCode.field.value ?? ''}
                onAccept={zipCode.field.onChange}
                onBlur={zipCode.field.onBlur}
              />
            </Field>
            <Field label="Cidade" error={errors.city} className="sm:col-span-1">
              <Input placeholder="São Paulo" {...register('city')} />
            </Field>
            <Field label="UF" error={errors.state}>
              <Input maxLength={2} placeholder="SP" className="uppercase" {...register('state')} />
            </Field>
          </div>
          <div className="grid gap-4 sm:grid-cols-6">
            <Field label="Logradouro" error={errors.street} className="sm:col-span-3">
              <Input placeholder="Rua das Flores" {...register('street')} />
            </Field>
            <Field label="Número" error={errors.number} className="sm:col-span-1">
              <Input placeholder="123" {...register('number')} />
            </Field>
            <Field label="Complemento" error={errors.complement} className="sm:col-span-2">
              <Input placeholder="Apto 45" {...register('complement')} />
            </Field>
          </div>
          <Field label="Bairro" error={errors.neighborhood}>
            <Input placeholder="Centro" {...register('neighborhood')} />
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? 'Salvando…' : submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({
  label,
  error,
  className,
  children,
}: {
  label: string;
  error?: FieldError;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ''}`}>
      <Label>{label}</Label>
      {children}
      {error?.message && <p className="text-sm font-medium text-destructive">{error.message}</p>}
    </div>
  );
}
