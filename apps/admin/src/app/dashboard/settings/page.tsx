'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { tenantApi } from '@/lib/api/tenant';
import { ApiError } from '@/lib/api-client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export default function SettingsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  // '' = padrão da plataforma (envia null).
  const [retention, setRetention] = useState('');

  const {
    data: tenant,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['tenant'],
    queryFn: () => tenantApi.getCurrent(),
  });

  useEffect(() => {
    if (tenant) {
      setName(tenant.name);
      setRetention(tenant.leadRetentionMonths ? String(tenant.leadRetentionMonths) : '');
    }
  }, [tenant]);

  const save = useMutation({
    mutationFn: () =>
      tenantApi.update({
        name: name.trim(),
        leadRetentionMonths: retention ? Number(retention) : null,
      }),
    onSuccess: async () => {
      setSaved(true);
      await qc.invalidateQueries({ queryKey: ['tenant'] });
      await qc.invalidateQueries({ queryKey: ['session'] });
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    save.mutate();
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando configurações…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Configurações</h2>
        <p className="text-sm text-muted-foreground">Dados básicos da imobiliária.</p>
      </div>

      {error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Erro ao carregar</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
      {save.error instanceof ApiError && (
        <Alert variant="destructive">
          <AlertTitle>Não foi possível salvar</AlertTitle>
          <AlertDescription>{save.error.message}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Identificação</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            <div className="max-w-md space-y-1.5">
              <Label htmlFor="tenant-name">Nome da imobiliária</Label>
              <Input
                id="tenant-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="max-w-md space-y-1.5">
              <Label htmlFor="tenant-slug">Slug (subdomínio)</Label>
              <Input id="tenant-slug" value={tenant?.slug ?? ''} disabled />
              <p className="text-xs text-muted-foreground">
                O slug define o endereço {tenant?.slug}.imobimaster.com.br e não pode ser alterado
                pelo painel — fale com o suporte se precisar migrar.
              </p>
            </div>
            <div className="max-w-md space-y-1.5">
              <Label htmlFor="tenant-retention">Retenção de leads (LGPD)</Label>
              <select
                id="tenant-retention"
                value={retention}
                onChange={(e) => setRetention(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                <option value="">Padrão da plataforma</option>
                {[6, 12, 18, 24, 36, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} meses
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground">
                Leads sem nenhuma interação por esse período têm nome, e-mail, telefone e mensagem
                anonimizados automaticamente. Eles continuam nas métricas, sem identificar a pessoa.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={save.isPending || !name.trim()}>
                {save.isPending ? 'Salvando…' : 'Salvar'}
              </Button>
              {saved && !save.isPending && <span className="text-sm text-emerald-600">Salvo!</span>}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
