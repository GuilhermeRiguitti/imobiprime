'use client';

import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { teamApi } from '@/lib/api/team';
import { ApiError } from '@/lib/api-client';
import { useSession } from '@/hooks/use-session';
import { usePermissions } from '@/hooks/use-permissions';
import { ROLE_LABELS } from '@/lib/permissions';
import { formatDateTime } from '@/lib/lead-labels';
import type { Role, TeamMember } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

const ROLES: Role[] = ['ADMIN', 'MODERADOR', 'EDITOR', 'MARKETING'];

const ROLE_HINTS: Record<Role, string> = {
  ADMIN: 'Acesso total, incluindo equipe, billing e domínios',
  MODERADOR: 'Opera imóveis e leads (sem áreas sensíveis)',
  EDITOR: 'Cria e edita imóveis; só visualiza leads',
  MARKETING: 'Marca, marketing/SEO e leads; nada sensível',
};

export default function TeamPage() {
  const qc = useQueryClient();
  const { data: session } = useSession();
  const { can } = usePermissions();
  const canManage = can('team.manage');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('EDITOR');
  const [invited, setInvited] = useState<string | null>(null);
  const [toRemove, setToRemove] = useState<TeamMember | null>(null);

  const { data: members, isLoading, error } = useQuery({
    queryKey: ['team'],
    queryFn: () => teamApi.list(),
  });

  const invite = useMutation({
    mutationFn: () => teamApi.invite({ email: inviteEmail.trim(), role: inviteRole }),
    onSuccess: async () => {
      setInvited(inviteEmail.trim());
      setInviteEmail('');
      await qc.invalidateQueries({ queryKey: ['team'] });
    },
  });

  const updateRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => teamApi.updateRole(id, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team'] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => teamApi.remove(id),
    onSuccess: async () => {
      setToRemove(null);
      await qc.invalidateQueries({ queryKey: ['team'] });
    },
  });

  function submitInvite(e: FormEvent) {
    e.preventDefault();
    setInvited(null);
    invite.mutate();
  }

  const mutationError = [invite.error, updateRole.error, remove.error].find(
    (e) => e instanceof ApiError,
  ) as ApiError | undefined;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Equipe</h2>
        <p className="text-sm text-muted-foreground">
          Membros com acesso a esta imobiliária e seus cargos.
        </p>
      </div>

      {canManage && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Convidar membro</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitInvite} className="grid gap-3 sm:grid-cols-[1fr_220px_auto]">
              <div className="space-y-1.5">
                <Label htmlFor="invite-email">E-mail</Label>
                <Input
                  id="invite-email"
                  type="email"
                  required
                  placeholder="colega@imobiliaria.com.br"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invite-role">Cargo</Label>
                <Select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as Role)}
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end">
                <Button type="submit" disabled={invite.isPending || !inviteEmail.trim()}>
                  {invite.isPending ? 'Enviando…' : 'Convidar'}
                </Button>
              </div>
            </form>
            <p className="mt-2 text-xs text-muted-foreground">{ROLE_HINTS[inviteRole]}</p>
            {invited && (
              <Alert className="mt-3">
                <AlertTitle>Convite enviado</AlertTitle>
                <AlertDescription>
                  {invited} recebeu um e-mail para ativar o acesso (ou, se já tem conta, basta fazer
                  login).
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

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
        <CardContent className="p-0">
          {isLoading ? (
            <p className="p-6 text-sm text-muted-foreground">Carregando equipe…</p>
          ) : (
            <div className="divide-y">
              {(members ?? []).map((m) => {
                const isSelf = m.user.id === session?.user?.id;
                return (
                  <div key={m.id} className="flex items-center gap-4 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">
                        {m.user.name ?? m.user.email}
                        {isSelf && <span className="ml-2 text-xs text-muted-foreground">(você)</span>}
                        {!m.user.name && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                            convite pendente
                          </span>
                        )}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {m.user.email} · desde {formatDateTime(m.createdAt)}
                      </p>
                    </div>
                    {canManage && !isSelf ? (
                      <>
                        <Select
                          aria-label={`Cargo de ${m.user.email}`}
                          className="w-40"
                          value={m.role}
                          disabled={updateRole.isPending}
                          onChange={(e) => updateRole.mutate({ id: m.id, role: e.target.value as Role })}
                        >
                          {ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                          onClick={() => setToRemove(m)}
                        >
                          Remover
                        </Button>
                      </>
                    ) : (
                      <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                        {ROLE_LABELS[m.role]}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!toRemove}
        title="Remover membro?"
        description={
          toRemove ? `${toRemove.user.email} perderá o acesso a esta imobiliária.` : undefined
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
