'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { domainsApi } from '@/lib/api/domains';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/hooks/use-session';
import type { Domain, DomainStatus } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const STATUS_LABELS: Record<DomainStatus, string> = {
  PENDING: 'Pendente',
  VERIFYING: 'Verificando DNS',
  ACTIVE: 'Ativo',
  ERROR: 'Erro',
};

const STATUS_BADGE: Record<DomainStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800',
  VERIFYING: 'bg-blue-100 text-blue-800',
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  ERROR: 'bg-red-100 text-red-800',
};

export default function DomainsPage() {
  const qc = useQueryClient();
  const { data: session } = useSession();
  const [hostname, setHostname] = useState('');
  const [toRemove, setToRemove] = useState<Domain | null>(null);
  const [toPromote, setToPromote] = useState<Domain | null>(null);

  const {
    data: domains,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['domains'],
    queryFn: () => domainsApi.list(),
  });

  const add = useMutation({
    mutationFn: () => domainsApi.add(hostname.trim().toLowerCase()),
    onSuccess: async () => {
      setHostname('');
      await qc.invalidateQueries({ queryKey: ['domains'] });
    },
  });

  const verify = useMutation({
    mutationFn: (id: string) => domainsApi.verify(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['domains'] }),
  });

  const setPrimary = useMutation({
    mutationFn: (id: string) => domainsApi.setPrimary(id),
    onSuccess: async () => {
      setToPromote(null);
      await qc.invalidateQueries({ queryKey: ['domains'] });
    },
  });

  const remove = useMutation({
    mutationFn: (id: string) => domainsApi.remove(id),
    onSuccess: async () => {
      setToRemove(null);
      await qc.invalidateQueries({ queryKey: ['domains'] });
    },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    add.mutate();
  }

  const mutationError = [add.error, verify.error, setPrimary.error, remove.error].find(
    (e) => e instanceof ApiError,
  ) as ApiError | undefined;

  const slug = session?.activeTenant?.slug;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Domínios</h2>
        <p className="text-sm text-muted-foreground">
          Endereços em que seu site público responde.
          {slug ? ` O subdomínio ${slug}.imobimaster.com.br já é seu por padrão.` : ''}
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
          <CardTitle className="text-base">Adicionar domínio próprio</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <div className="min-w-64 flex-1 space-y-1.5">
              <Label htmlFor="domain-hostname">Domínio</Label>
              <Input
                id="domain-hostname"
                required
                placeholder="www.suaimobiliaria.com.br"
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={add.isPending || !hostname.trim()}>
              {add.isPending ? 'Adicionando…' : 'Adicionar'}
            </Button>
          </form>
          <div className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Como apontar o DNS:</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-4">
              <li>Adicione o domínio acima: mostramos os registros DNS exatos dele na lista.</li>
              <li>
                No seu provedor de domínio (Registro.br, GoDaddy…), crie esses registros. Se usar
                Cloudflare, deixe o proxy desligado (nuvem cinza).
              </li>
              <li>Volte aqui e clique em “Verificar” — a propagação pode levar até 24h.</li>
              <li>Com o DNS confirmado, o certificado SSL é emitido automaticamente.</li>
            </ol>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Carregando domínios…</p>
          ) : (domains ?? []).length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              Nenhum domínio cadastrado além do subdomínio padrão.
            </p>
          ) : (
            <div className="divide-y">
              {(domains ?? []).map((d) => (
                <div key={d.id} className="flex items-center gap-4 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="truncate font-mono text-sm font-medium">{d.hostname}</p>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_BADGE[d.status]}`}
                      >
                        {STATUS_LABELS[d.status]}
                      </span>
                      {d.isPrimary && (
                        <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs">
                          principal
                        </span>
                      )}
                    </div>
                    {d.dnsRecords.length > 0 && (
                      <table className="mt-2 text-xs text-muted-foreground">
                        <tbody>
                          {d.dnsRecords.map((r) => (
                            <tr key={`${r.type}-${r.name}-${r.value}`}>
                              <td className="pr-3 font-medium text-foreground">{r.type}</td>
                              <td className="pr-3 font-mono">{r.name}</td>
                              <td className="break-all font-mono">{r.value}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  {d.status !== 'ACTIVE' && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={verify.isPending}
                      onClick={() => verify.mutate(d.id)}
                    >
                      Verificar
                    </Button>
                  )}
                  {d.status === 'ACTIVE' && !d.isPrimary && (
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={setPrimary.isPending}
                      onClick={() => setToPromote(d)}
                    >
                      Tornar principal
                    </Button>
                  )}
                  {!d.isPrimary && !d.isPlatform && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setToRemove(d)}
                    >
                      Remover
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!toPromote}
        title="Tornar este o endereço principal?"
        description={
          toPromote
            ? toPromote.isPlatform
              ? `${toPromote.hostname} volta a ser o endereço oficial do site. Os domínios próprios continuam funcionando, mas passam a redirecionar para ele.`
              : `${toPromote.hostname} vira o endereço oficial do site: os outros endereços (inclusive o subdomínio) passam a redirecionar para ele, e o Google indexa só este. Pode levar até 1 minuto para refletir.`
            : undefined
        }
        confirmLabel="Tornar principal"
        pending={setPrimary.isPending}
        onConfirm={() => toPromote && setPrimary.mutate(toPromote.id)}
        onCancel={() => setToPromote(null)}
      />

      <ConfirmDialog
        open={!!toRemove}
        title="Remover domínio?"
        description={
          toRemove ? `${toRemove.hostname} deixará de responder pelo seu site.` : undefined
        }
        confirmLabel="Remover"
        destructive
        pending={remove.isPending}
        onConfirm={() => toRemove && remove.mutate(toRemove.id)}
        onCancel={() => setToRemove(null)}
      />
    </div>
  );
}
