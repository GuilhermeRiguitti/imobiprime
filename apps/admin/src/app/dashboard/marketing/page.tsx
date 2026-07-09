'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { marketingApi } from '@/lib/api/marketing';
import { ApiError } from '@/lib/api-client';
import { usePermissions } from '@/hooks/use-permissions';
import type { PageSeo, UpsertPageSeoInput } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface TrackingForm {
  ga4Id: string;
  gtmId: string;
  metaPixelId: string;
  customHead: string;
}

const EMPTY_SEO: UpsertPageSeoInput = { path: '/', title: '', description: '', ogImage: '', robots: '' };

export default function MarketingPage() {
  const qc = useQueryClient();
  const { can } = usePermissions();
  const canEdit = can('marketing.edit');

  const { data: config, isLoading, error } = useQuery({
    queryKey: ['marketing'],
    queryFn: () => marketingApi.get(),
  });

  const [tracking, setTracking] = useState<TrackingForm>({
    ga4Id: '',
    gtmId: '',
    metaPixelId: '',
    customHead: '',
  });
  const [savedTracking, setSavedTracking] = useState(false);
  const [seoForm, setSeoForm] = useState<UpsertPageSeoInput>(EMPTY_SEO);
  const [seoToDelete, setSeoToDelete] = useState<PageSeo | null>(null);

  useEffect(() => {
    if (!config) return;
    setTracking({
      ga4Id: config.ga4Id ?? '',
      gtmId: config.gtmId ?? '',
      metaPixelId: config.metaPixelId ?? '',
      customHead: config.customHead ?? '',
    });
  }, [config]);

  const saveTracking = useMutation({
    mutationFn: () =>
      marketingApi.update({
        ga4Id: tracking.ga4Id.trim() || null,
        gtmId: tracking.gtmId.trim() || null,
        metaPixelId: tracking.metaPixelId.trim() || null,
        customHead: tracking.customHead.trim() || null,
      }),
    onSuccess: async () => {
      setSavedTracking(true);
      await qc.invalidateQueries({ queryKey: ['marketing'] });
    },
  });

  const saveSeo = useMutation({
    mutationFn: () =>
      marketingApi.upsertPageSeo({
        path: seoForm.path.trim(),
        title: seoForm.title?.toString().trim() || null,
        description: seoForm.description?.toString().trim() || null,
        ogImage: seoForm.ogImage?.toString().trim() || null,
        robots: seoForm.robots?.toString().trim() || null,
      }),
    onSuccess: async () => {
      setSeoForm(EMPTY_SEO);
      await qc.invalidateQueries({ queryKey: ['marketing'] });
    },
  });

  const deleteSeo = useMutation({
    mutationFn: (path: string) => marketingApi.deletePageSeo(path),
    onSuccess: async () => {
      setSeoToDelete(null);
      await qc.invalidateQueries({ queryKey: ['marketing'] });
    },
  });

  function submitTracking(e: FormEvent) {
    e.preventDefault();
    setSavedTracking(false);
    saveTracking.mutate();
  }

  function submitSeo(e: FormEvent) {
    e.preventDefault();
    saveSeo.mutate();
  }

  const mutationError = [saveTracking.error, saveSeo.error, deleteSeo.error].find(
    (e) => e instanceof ApiError,
  ) as ApiError | undefined;

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando marketing…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Marketing & SEO</h2>
        <p className="text-sm text-muted-foreground">
          Tags de rastreamento e SEO por página do seu site público.
        </p>
      </div>

      {error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {mutationError && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível salvar</AlertTitle>
          <AlertDescription>{mutationError.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Rastreamento</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitTracking} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="mk-gtm">Google Tag Manager (recomendado)</Label>
                <Input
                  id="mk-gtm"
                  placeholder="GTM-XXXXXXX"
                  value={tracking.gtmId}
                  onChange={(e) => setTracking((t) => ({ ...t, gtmId: e.target.value }))}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mk-ga4">Google Analytics 4</Label>
                <Input
                  id="mk-ga4"
                  placeholder="G-XXXXXXXXXX"
                  value={tracking.ga4Id}
                  onChange={(e) => setTracking((t) => ({ ...t, ga4Id: e.target.value }))}
                  disabled={!canEdit}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="mk-pixel">Meta Pixel</Label>
                <Input
                  id="mk-pixel"
                  placeholder="000000000000000"
                  value={tracking.metaPixelId}
                  onChange={(e) => setTracking((t) => ({ ...t, metaPixelId: e.target.value }))}
                  disabled={!canEdit}
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              As tags só disparam no site após o visitante aceitar cookies (LGPD). Prefira
              centralizar tudo no GTM.
            </p>

            <div className="space-y-1.5">
              <Label htmlFor="mk-head">Scripts adicionais no &lt;head&gt; (avançado)</Label>
              <textarea
                id="mk-head"
                className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="<!-- use com cautela: código executa no seu site -->"
                value={tracking.customHead}
                onChange={(e) => setTracking((t) => ({ ...t, customHead: e.target.value }))}
                disabled={!canEdit}
              />
              <p className="text-xs text-amber-700">
                ⚠️ Código inserido aqui roda no navegador dos seus visitantes. Cole apenas snippets
                de fontes confiáveis.
              </p>
            </div>

            {canEdit && (
              <div className="flex items-center gap-3">
                <Button type="submit" disabled={saveTracking.isPending}>
                  {saveTracking.isPending ? 'Salvando…' : 'Salvar rastreamento'}
                </Button>
                {savedTracking && !saveTracking.isPending && (
                  <span className="text-sm text-emerald-600">Salvo!</span>
                )}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">SEO por página</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(config?.pages ?? []).length > 0 ? (
            <div className="divide-y rounded-md border">
              {(config?.pages ?? []).map((p) => (
                <div key={p.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-sm font-medium">{p.path}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {p.title || 'Sem título'} {p.description ? `· ${p.description}` : ''}
                    </p>
                  </div>
                  {canEdit && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setSeoForm({
                            path: p.path,
                            title: p.title ?? '',
                            description: p.description ?? '',
                            ogImage: p.ogImage ?? '',
                            robots: p.robots ?? '',
                          })
                        }
                      >
                        Editar
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setSeoToDelete(p)}
                      >
                        Remover
                      </Button>
                    </>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhuma página com SEO customizado. As páginas de imóvel já geram meta tags
              automaticamente — use isto para sobrescrever home, páginas institucionais etc.
            </p>
          )}

          {canEdit && (
            <form onSubmit={submitSeo} className="space-y-3 rounded-md border p-4">
              <p className="text-sm font-medium">Adicionar / editar página</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="seo-path">Path</Label>
                  <Input
                    id="seo-path"
                    required
                    placeholder="/ ou /sobre"
                    value={seoForm.path}
                    onChange={(e) => setSeoForm((f) => ({ ...f, path: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seo-title">Título</Label>
                  <Input
                    id="seo-title"
                    placeholder="Título da aba/busca"
                    value={seoForm.title ?? ''}
                    onChange={(e) => setSeoForm((f) => ({ ...f, title: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seo-description">Descrição</Label>
                <Input
                  id="seo-description"
                  placeholder="Resumo exibido nos resultados de busca"
                  value={seoForm.description ?? ''}
                  onChange={(e) => setSeoForm((f) => ({ ...f, description: e.target.value }))}
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="seo-og">Imagem OG (URL)</Label>
                  <Input
                    id="seo-og"
                    type="url"
                    placeholder="https://…"
                    value={seoForm.ogImage ?? ''}
                    onChange={(e) => setSeoForm((f) => ({ ...f, ogImage: e.target.value }))}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="seo-robots">Robots</Label>
                  <Input
                    id="seo-robots"
                    placeholder="index,follow (padrão) ou noindex"
                    value={seoForm.robots ?? ''}
                    onChange={(e) => setSeoForm((f) => ({ ...f, robots: e.target.value }))}
                  />
                </div>
              </div>
              <Button type="submit" disabled={saveSeo.isPending || !seoForm.path.trim()}>
                {saveSeo.isPending ? 'Salvando…' : 'Salvar página'}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!seoToDelete}
        title="Remover SEO da página?"
        description={seoToDelete ? `As meta tags customizadas de ${seoToDelete.path} serão removidas.` : undefined}
        confirmLabel="Remover"
        destructive
        pending={deleteSeo.isPending}
        onConfirm={() => seoToDelete && deleteSeo.mutate(seoToDelete.path)}
        onCancel={() => setSeoToDelete(null)}
      />
    </div>
  );
}
