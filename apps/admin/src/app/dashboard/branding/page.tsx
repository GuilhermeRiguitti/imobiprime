'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  useForm,
  useFormContext,
  useController,
  useFieldArray,
  type FieldPath,
} from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';

import { brandingApi, uploadBrandingImage } from '@/lib/api/branding';
import { ACCEPTED_IMAGE_TYPES } from '@/lib/api/media';
import {
  brandingSchema,
  CONTACT_INFO_LIMITS,
  SITE_CONTENT_LIMITS,
  type BrandingFormValues,
} from '@/lib/yup-schemas';
import { SITE_TEMPLATES, DEFAULT_SITE_TEMPLATE } from '@/lib/site-templates';
import { usePermissions } from '@/hooks/use-permissions';
import { useSession } from '@/hooks/use-session';
import { ApiError } from '@/lib/api-client';
import type {
  Branding,
  BrandingContactInfo,
  BrandingContent,
  BrandingSocialLinks,
  ThemeMode,
  Radius,
  HeaderStyle,
  UpdateBrandingInput,
} from '@/types';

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
  template: DEFAULT_SITE_TEMPLATE,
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
  content: {
    heroTitle: '',
    heroSubtitle: '',
    featuredTitle: '',
    featuredDescription: '',
    contactTitle: '',
    contactText: '',
    aboutText: '',
  },
  contactInfo: {
    creci: '',
    phone: '',
    email: '',
    address: '',
    businessHours: '',
  },
};

function toForm(b: Branding): BrandingFormValues {
  return {
    themeMode: b.themeMode ?? 'light',
    template: b.template ?? DEFAULT_SITE_TEMPLATE,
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
    content: { ...DEFAULTS.content, ...(b.content ?? {}) },
    contactInfo: { ...DEFAULTS.contactInfo, ...(b.contactInfo ?? {}) },
  };
}

/** Só as chaves preenchidas: vazio = bloco oculto no site (ADR-031). */
function filled<T extends object>(obj: T | undefined): Partial<T> {
  const out: Partial<T> = {};
  for (const [k, val] of Object.entries(obj ?? {})) {
    if (typeof val === 'string' && val.trim()) (out as Record<string, string>)[k] = val.trim();
  }
  return out;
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
    template: v.template,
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
    content: filled(v.content) as BrandingContent,
    contactInfo: filled(v.contactInfo) as BrandingContactInfo,
  };
}

export default function BrandingPage() {
  const qc = useQueryClient();
  const { can } = usePermissions();
  const { data: session } = useSession();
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
                <CardTitle className="text-base">Template do site</CardTitle>
                <CardDescription>
                  Define o layout da vitrine pública. As cores e fontes abaixo continuam valendo em
                  qualquer template.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <SelectField name="template" label="Layout">
                  {SITE_TEMPLATES.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.label}
                    </option>
                  ))}
                </SelectField>
                <p className="mt-2 text-sm text-muted-foreground">
                  {
                    SITE_TEMPLATES.find(
                      (t) => t.name === (values.template ?? DEFAULT_SITE_TEMPLATE),
                    )?.description
                  }
                </p>
              </CardContent>
            </Card>

            {/* Conteúdo — agrupado na ordem em que aparece no site */}
            <div className="pt-2">
              <h3 className="text-base font-semibold">Textos do site</h3>
              <p className="text-sm text-muted-foreground">
                O site só mostra o que você escrever aqui. Campo em branco = o bloco fica oculto (ou
                aparece só com o nome da imobiliária). Nada é preenchido automaticamente.
              </p>
            </div>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Topo da página inicial</CardTitle>
                <CardDescription>Aparece sobre a foto principal, acima da busca.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <TextField
                  name="content.heroTitle"
                  label="Título"
                  maxLength={SITE_CONTENT_LIMITS.heroTitle}
                  placeholder="Ex.: Imóveis em Campinas e região"
                  hint="Frase curta sobre onde e com o que vocês trabalham. Em branco, o título é o nome da imobiliária."
                />
                <TextField
                  name="content.heroSubtitle"
                  label="Subtítulo"
                  multiline
                  maxLength={SITE_CONTENT_LIMITS.heroSubtitle}
                  placeholder="Ex.: Venda e locação de casas e apartamentos desde 2005."
                  hint="Uma ou duas linhas que complementam o título."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Seção de imóveis</CardTitle>
                <CardDescription>
                  A grade com os imóveis mais recentes da página inicial.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <TextField
                  name="content.featuredTitle"
                  label="Título da seção"
                  maxLength={SITE_CONTENT_LIMITS.featuredTitle}
                  placeholder="Ex.: Lançamentos e oportunidades"
                  hint="Em branco, a seção se chama apenas “Imóveis” e mostra quantos estão disponíveis."
                />
                <TextField
                  name="content.featuredDescription"
                  label="Descrição da seção"
                  multiline
                  maxLength={SITE_CONTENT_LIMITS.featuredDescription}
                  hint="Opcional. Uma frase sobre os imóveis que vocês oferecem."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Contato e atendimento</CardTitle>
                <CardDescription>
                  Usados no topo do site (WhatsApp e telefone), nos imóveis, no bloco de contato e
                  no rodapé.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <TextField
                    name="socialLinks.whatsapp"
                    label="WhatsApp"
                    placeholder="5519999999999"
                    hint="Com DDI e DDD, só números. Ativa os botões de WhatsApp do site."
                  />
                  <TextField
                    name="contactInfo.phone"
                    label="Telefone"
                    maxLength={CONTACT_INFO_LIMITS.phone}
                    placeholder="(19) 3333-4444"
                    hint="Como deve aparecer no site."
                  />
                  <TextField
                    name="contactInfo.email"
                    label="E-mail"
                    maxLength={CONTACT_INFO_LIMITS.email}
                    placeholder="contato@suaimobiliaria.com.br"
                  />
                  <TextField
                    name="contactInfo.creci"
                    label="CRECI"
                    maxLength={CONTACT_INFO_LIMITS.creci}
                    placeholder="CRECI 12345-J"
                    hint="Exibido no rodapé e na página do imóvel."
                  />
                </div>
                <TextField
                  name="contactInfo.address"
                  label="Endereço"
                  multiline
                  maxLength={CONTACT_INFO_LIMITS.address}
                  placeholder="Rua Exemplo, 100 — Centro, Campinas/SP"
                  hint="Endereço do escritório, se atende presencialmente."
                />
                <TextField
                  name="contactInfo.businessHours"
                  label="Horário de atendimento"
                  maxLength={CONTACT_INFO_LIMITS.businessHours}
                  placeholder="Seg. a sex., 9h às 18h · Sáb., 9h às 13h"
                />
                <TextField
                  name="content.contactTitle"
                  label="Título do bloco de contato"
                  maxLength={SITE_CONTENT_LIMITS.contactTitle}
                  placeholder="Ex.: Fale com um corretor"
                  hint="Em branco, o bloco se chama apenas “Contato”."
                />
                <TextField
                  name="content.contactText"
                  label="Texto do bloco de contato"
                  multiline
                  maxLength={SITE_CONTENT_LIMITS.contactText}
                  hint="Opcional. Ex.: como vocês atendem, em quanto tempo respondem."
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Rodapé</CardTitle>
              </CardHeader>
              <CardContent>
                <TextField
                  name="content.aboutText"
                  label="Sobre a imobiliária"
                  multiline
                  maxLength={SITE_CONTENT_LIMITS.aboutText}
                  placeholder="Ex.: Há 20 anos ajudando famílias de Campinas a encontrar o imóvel certo."
                  hint="Aparece no rodapé, ao lado do logo. Em branco, o rodapé mostra só a marca e os contatos."
                />
              </CardContent>
            </Card>

            <div className="pt-2">
              <h3 className="text-base font-semibold">Aparência</h3>
            </div>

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
                <CardDescription>
                  Nomes do Google Fonts (ex.: Inter, Poppins, Roboto).
                </CardDescription>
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
                <CardDescription>
                  Envie um arquivo (JPG/PNG/WebP até 10 MB) ou cole uma URL pública.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <ImageField name="logoUrl" label="Logo (claro)" />
                <ImageField name="logoDarkUrl" label="Logo (escuro)" />
                <ImageField name="faviconUrl" label="Favicon" />
                <ImageField name="ogImageUrl" label="Imagem de compartilhamento (OG)" />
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
                  <p className="text-sm text-muted-foreground">
                    Nenhum banner. Clique em “Adicionar”.
                  </p>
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
                    <ImageField name={`banners.${i}.imageUrl`} label="Imagem" />
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <TextField
                        name={`banners.${i}.link`}
                        label="Link (opcional)"
                        placeholder="https://…"
                      />
                      <TextField
                        name={`banners.${i}.alt`}
                        label="Texto alternativo"
                        placeholder="Descrição"
                      />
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
                <TextField
                  name="socialLinks.instagram"
                  label="Instagram"
                  placeholder="https://instagram.com/…"
                />
                <TextField
                  name="socialLinks.facebook"
                  label="Facebook"
                  placeholder="https://facebook.com/…"
                />
                <TextField
                  name="socialLinks.youtube"
                  label="YouTube"
                  placeholder="https://youtube.com/…"
                />
                <TextField
                  name="socialLinks.linkedin"
                  label="LinkedIn"
                  placeholder="https://linkedin.com/…"
                />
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
            <BrandingPreview
              values={values}
              tenantName={session?.activeTenant?.name ?? 'Sua imobiliária'}
            />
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
  hint,
  maxLength,
  multiline = false,
}: {
  name: FieldPath<BrandingFormValues>;
  label: string;
  placeholder?: string;
  /** Dica do que escrever, abaixo do campo. */
  hint?: string;
  /** Mostra contador e impede digitar além do limite (o yup e a API validam também). */
  maxLength?: number;
  multiline?: boolean;
}) {
  const { control } = useFormContext<BrandingFormValues>();
  const { field, fieldState } = useController({ name, control });
  const value = (field.value as string) ?? '';
  const hintId = hint || maxLength ? `${name}-hint` : undefined;
  const common = {
    id: name,
    placeholder,
    value,
    maxLength,
    onChange: field.onChange,
    onBlur: field.onBlur,
    'aria-describedby': hintId,
  };

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      {multiline ? (
        <textarea
          rows={3}
          {...common}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
      ) : (
        <Input {...common} />
      )}
      {hintId && (
        <p id={hintId} className="flex justify-between gap-3 text-xs text-muted-foreground">
          <span>{hint}</span>
          {maxLength && (
            <span className="shrink-0 tabular-nums">
              {value.length}/{maxLength}
            </span>
          )}
        </p>
      )}
      {fieldState.error && (
        <p className="text-sm font-medium text-destructive">{fieldState.error.message}</p>
      )}
    </div>
  );
}

/** Campo de imagem: aceita URL manual OU upload direto (presigned R2/mock). */
function ImageField({ name, label }: { name: FieldPath<BrandingFormValues>; label: string }) {
  const { control } = useFormContext<BrandingFormValues>();
  const { field, fieldState } = useController({ name, control });
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  async function onFilePicked(fileList: FileList | null) {
    const file = fileList?.[0];
    if (!file) return;
    setUploadError(null);
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setUploadError('Formato não suportado (use JPG, PNG, WebP, AVIF ou GIF).');
      return;
    }
    setUploading(true);
    try {
      const url = await uploadBrandingImage(file);
      field.onChange(url);
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : 'Falha no upload');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  const value = (field.value as string) ?? '';

  return (
    <div className="space-y-1.5">
      <Label htmlFor={name}>{label}</Label>
      <div className="flex items-center gap-2">
        {value && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt="" className="h-10 w-10 shrink-0 rounded-md border object-contain" />
        )}
        <Input
          id={name}
          placeholder="https://…"
          value={value}
          onChange={field.onChange}
          onBlur={field.onBlur}
        />
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_IMAGE_TYPES.join(',')}
          hidden
          onChange={(e) => onFilePicked(e.target.files)}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? 'Enviando…' : 'Enviar'}
        </Button>
      </div>
      {uploadError && <p className="text-sm font-medium text-destructive">{uploadError}</p>}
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
