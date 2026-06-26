'use client';

import { useEffect, type ReactNode } from 'react';
import { useForm, useFormContext, useController, useFieldArray, type FieldPath } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { brandingApi } from '@/lib/api/branding';
import { brandingSchema, type BrandingFormValues } from '@/lib/yup-schemas';
import { usePermissions } from '@/hooks/use-permissions';
import { ApiError } from '@/lib/api-client';
import type { Branding, BrandingSocialLinks, ThemeMode, Radius, HeaderStyle, UpdateBrandingInput } from '@/types';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Form } from '@/components/ui/form';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { BrandingPreview } from '@/components/branding/branding-preview';

const HEX = /^#[0-9a-fA-F]{6}$/;

const DEFAULTS: BrandingFormValues = {
  themeMode: 'light',
  primaryColor: '#2563eb',
  secondaryColor: '#1e293b',
  accentColor: '#0ea5e9',
  backgroundColor: '#ffffff',
  textColor: '#0f172a',
  buttonColor: '#2563eb',
  buttonTextColor: '#ffffff',
  headerColor: '#ffffff',
  footerColor: '#1e293b',
  fontFamily: 'Inter',
  headingFontFamily: '',
  radius: 'md',
  headerStyle: 'solid',
  logoUrl: '',
  logoDarkUrl: '',
  faviconUrl: '',
  ogImageUrl: '',
  banners: [],
  socialLinks: {
    instagram: '',
    facebook: '',
    whatsapp: '',
    youtube: '',
    linkedin: '',
    x: '',
    website: '',
  },
};

function toForm(b: Branding): BrandingFormValues {
  return {
    themeMode: b.themeMode ?? 'light',
    primaryColor: b.primaryColor,
    secondaryColor: b.secondaryColor,
    accentColor: b.accentColor,
    backgroundColor: b.backgroundColor,
    textColor: b.textColor,
    buttonColor: b.buttonColor,
    buttonTextColor: b.buttonTextColor,
    headerColor: b.headerColor ?? '#ffffff',
    footerColor: b.footerColor ?? '#1e293b',
    fontFamily: b.fontFamily ?? 'Inter',
    headingFontFamily: b.headingFontFamily ?? '',
    radius: b.radius ?? 'md',
    headerStyle: b.headerStyle ?? 'solid',
    logoUrl: b.logoUrl ?? '',
    logoDarkUrl: b.logoDarkUrl ?? '',
    faviconUrl: b.faviconUrl ?? '',
    ogImageUrl: b.ogImageUrl ?? '',
    banners: (b.banners ?? []).map((x) => ({
      imageUrl: x.imageUrl ?? '',
      link: x.link ?? '',
      alt: x.alt ?? '',
    })),
    socialLinks: {
      instagram: b.socialLinks?.instagram ?? '',
      facebook: b.socialLinks?.facebook ?? '',
      whatsapp: b.socialLinks?.whatsapp ?? '',
      youtube: b.socialLinks?.youtube ?? '',
      linkedin: b.socialLinks?.linkedin ?? '',
      x: b.socialLinks?.x ?? '',
      website: b.socialLinks?.website ?? '',
    },
  };
}

const emptyToNull = (s: string | undefined) => (s && s.trim() ? s.trim() : null);

function toPayload(v: BrandingFormValues): UpdateBrandingInput {
  const banners = (v.banners ?? [])
    .filter((b) => b.imageUrl && b.imageUrl.trim())
    .map((b) => ({
      imageUrl: b.imageUrl!.trim(),
      ...(b.link?.trim() ? { link: b.link.trim() } : {}),
      ...(b.alt?.trim() ? { alt: b.alt.trim() } : {}),
    }));

  const socialLinks: BrandingSocialLinks = {};
  for (const [k, val] of Object.entries(v.socialLinks ?? {})) {
    if (val && String(val).trim()) socialLinks[k as keyof BrandingSocialLinks] = String(val).trim();
  }

  return {
    themeMode: v.themeMode as ThemeMode,
    primaryColor: v.primaryColor,
    secondaryColor: v.secondaryColor,
    accentColor: v.accentColor,
    backgroundColor: v.backgroundColor,
    textColor: v.textColor,
    buttonColor: v.buttonColor,
    buttonTextColor: v.buttonTextColor,
    headerColor: v.headerColor,
    footerColor: v.footerColor,
    fontFamily: v.fontFamily.trim(),
    headingFontFamily: emptyToNull(v.headingFontFamily),
    radius: v.radius as Radius,
    headerStyle: v.headerStyle as HeaderStyle,
    logoUrl: emptyToNull(v.logoUrl),
    logoDarkUrl: emptyToNull(v.logoDarkUrl),
    faviconUrl: emptyToNull(v.faviconUrl),
    ogImageUrl: emptyToNull(v.ogImageUrl),
    banners,
    socialLinks,
  };
}

export default function BrandingPage() {
  const qc = useQueryClient();
  const { can } = usePermissions();
  const canEdit = can('branding.edit');

  const { data, isLoading, error } = useQuery({
    queryKey: ['branding'],
    queryFn: brandingApi.get,
    retry: false,
  });

  const form = useForm<BrandingFormValues>({
    resolver: yupResolver(brandingSchema),
    defaultValues: DEFAULTS,
  });
  const { reset, handleSubmit, watch, control } = form;

  useEffect(() => {
    if (data) reset(toForm(data));
  }, [data, reset]);

  const mutation = useMutation({
    mutationFn: (input: UpdateBrandingInput) => brandingApi.update(input),
    onSuccess: (updated) => {
      qc.setQueryData(['branding'], updated);
      reset(toForm(updated));
    },
  });

  const banners = useFieldArray({ control, name: 'banners' });
  const values = watch();

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Carregando branding…</p>;
  }

  if (error instanceof ApiError && error.isForbidden) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Sem acesso</AlertTitle>
        <AlertDescription>Seu cargo não tem acesso à personalização da marca.</AlertDescription>
      </Alert>
    );
  }

  return (
    <Form {...form}>
      <form
        onSubmit={handleSubmit((v) => mutation.mutate(toPayload(v)))}
        className="grid grid-cols-1 gap-6 lg:grid-cols-3"
      >
        {/* coluna do editor */}
        <div className="space-y-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold">Marca & Site</h2>
              <p className="text-sm text-muted-foreground">
                Personalize a aparência da sua vitrine pública.
              </p>
            </div>
          </div>

          {!canEdit && (
            <Alert>
              <AlertTitle>Somente leitura</AlertTitle>
              <AlertDescription>
                Seu cargo pode visualizar, mas não salvar alterações de marca.
              </AlertDescription>
            </Alert>
          )}

          {mutation.isSuccess && (
            <Alert>
              <AlertTitle>Salvo!</AlertTitle>
              <AlertDescription>A marca foi atualizada com sucesso.</AlertDescription>
            </Alert>
          )}
          {mutation.isError && (
            <Alert variant="destructive">
              <AlertTitle>Erro ao salvar</AlertTitle>
              <AlertDescription>
                {mutation.error instanceof ApiError
                  ? mutation.error.message
                  : 'Não foi possível salvar. Tente novamente.'}
              </AlertDescription>
            </Alert>
          )}

          <fieldset disabled={!canEdit} className="space-y-6">
            {/* Tema */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tema & forma</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <SelectField name="themeMode" label="Modo">
                  <option value="light">Claro</option>
                  <option value="dark">Escuro</option>
                  <option value="auto">Automático</option>
                </SelectField>
                <SelectField name="radius" label="Arredondamento">
                  <option value="none">Reto</option>
                  <option value="sm">Pequeno</option>
                  <option value="md">Médio</option>
                  <option value="lg">Grande</option>
                  <option value="xl">Extra</option>
                  <option value="full">Total</option>
                </SelectField>
                <SelectField name="headerStyle" label="Estilo do header">
                  <option value="solid">Sólido</option>
                  <option value="transparent">Transparente</option>
                  <option value="minimal">Minimalista</option>
                </SelectField>
              </CardContent>
            </Card>

            {/* Cores */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Cores</CardTitle>
                <CardDescription>Use o seletor ou cole o código hexadecimal.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ColorField name="primaryColor" label="Primária" />
                <ColorField name="secondaryColor" label="Secundária" />
                <ColorField name="accentColor" label="Destaque" />
                <ColorField name="backgroundColor" label="Fundo" />
                <ColorField name="textColor" label="Texto" />
                <ColorField name="buttonColor" label="Botão" />
                <ColorField name="buttonTextColor" label="Texto do botão" />
                <ColorField name="headerColor" label="Header" />
                <ColorField name="footerColor" label="Footer" />
              </CardContent>
            </Card>

            {/* Tipografia */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tipografia</CardTitle>
                <CardDescription>Nomes do Google Fonts (ex.: Inter, Poppins, Roboto).</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField name="fontFamily" label="Fonte do corpo" placeholder="Inter" />
                <TextField
                  name="headingFontFamily"
                  label="Fonte dos títulos (opcional)"
                  placeholder="Igual ao corpo"
                />
              </CardContent>
            </Card>

            {/* Logos & imagens */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Logos & imagens</CardTitle>
                <CardDescription>URLs públicas (https://). Upload chega em breve.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField name="logoUrl" label="Logo (claro)" placeholder="https://…" />
                <TextField name="logoDarkUrl" label="Logo (escuro)" placeholder="https://…" />
                <TextField name="faviconUrl" label="Favicon" placeholder="https://…" />
                <TextField name="ogImageUrl" label="Imagem de compartilhamento (OG)" placeholder="https://…" />
              </CardContent>
            </Card>

            {/* Banners */}
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="text-base">Banners</CardTitle>
                  <CardDescription>Imagens de destaque na home.</CardDescription>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => banners.append({ imageUrl: '', link: '', alt: '' })}
                >
                  Adicionar
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {banners.fields.length === 0 && (
                  <p className="text-sm text-muted-foreground">Nenhum banner. Clique em “Adicionar”.</p>
                )}
                {banners.fields.map((field, i) => (
                  <div key={field.id} className="space-y-3 rounded-md border p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">Banner {i + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => banners.remove(i)}
                      >
                        Remover
                      </Button>
                    </div>
                    <TextField
                      name={`banners.${i}.imageUrl`}
                      label="Imagem (URL)"
                      placeholder="https://…"
                    />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <TextField name={`banners.${i}.link`} label="Link (opcional)" placeholder="https://…" />
                      <TextField name={`banners.${i}.alt`} label="Texto alternativo" placeholder="Descrição" />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Redes sociais */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Redes sociais</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField name="socialLinks.instagram" label="Instagram" placeholder="https://instagram.com/…" />
                <TextField name="socialLinks.facebook" label="Facebook" placeholder="https://facebook.com/…" />
                <TextField name="socialLinks.whatsapp" label="WhatsApp" placeholder="5511999999999" />
                <TextField name="socialLinks.youtube" label="YouTube" placeholder="https://youtube.com/…" />
                <TextField name="socialLinks.linkedin" label="LinkedIn" placeholder="https://linkedin.com/…" />
                <TextField name="socialLinks.x" label="X (Twitter)" placeholder="https://x.com/…" />
                <TextField name="socialLinks.website" label="Site" placeholder="https://…" />
              </CardContent>
            </Card>

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={!canEdit || mutation.isPending}>
                {mutation.isPending ? 'Salvando…' : 'Salvar alterações'}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={mutation.isPending}
                onClick={() => data && reset(toForm(data))}
              >
                Desfazer
              </Button>
            </div>
          </fieldset>
        </div>

        {/* coluna do preview */}
        <div className="lg:col-span-1">
          <div className="sticky top-6 space-y-2">
            <p className="text-sm font-medium text-muted-foreground">Pré-visualização</p>
            <BrandingPreview values={values} />
          </div>
        </div>
      </form>
    </Form>
  );
}

// ── Campos ────────────────────────────────────────────────────────────────

function ColorField({ name, label }: { name: FieldPath<BrandingFormValues>; label: string }) {
  const { control } = useFormContext<BrandingFormValues>();
  const { field, fieldState } = useController({ name, control });
  const value = (field.value as string) ?? '';
  const swatch = HEX.test(value) ? value : '#000000';

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={swatch}
          onChange={(e) => field.onChange(e.target.value)}
          className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-input bg-background p-1"
          aria-label={label}
        />
        <Input id={name} value={value} onChange={field.onChange} className="font-mono uppercase" />
      </div>
      {fieldState.error && (
        <p className="text-sm font-medium text-destructive">{fieldState.error.message}</p>
      )}
    </div>
  );
}

function TextField({
  name,
  label,
  placeholder,
}: {
  name: FieldPath<BrandingFormValues>;
  label: string;
  placeholder?: string;
}) {
  const { control } = useFormContext<BrandingFormValues>();
  const { field, fieldState } = useController({ name, control });

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        placeholder={placeholder}
        value={(field.value as string) ?? ''}
        onChange={field.onChange}
        onBlur={field.onBlur}
      />
      {fieldState.error && (
        <p className="text-sm font-medium text-destructive">{fieldState.error.message}</p>
      )}
    </div>
  );
}

function SelectField({
  name,
  label,
  children,
}: {
  name: FieldPath<BrandingFormValues>;
  label: string;
  children: ReactNode;
}) {
  const { control } = useFormContext<BrandingFormValues>();
  const { field } = useController({ name, control });

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <Select id={name} value={(field.value as string) ?? ''} onChange={field.onChange}>
        {children}
      </Select>
    </div>
  );
}
