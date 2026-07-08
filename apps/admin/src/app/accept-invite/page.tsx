'use client';

import { Suspense, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

function AcceptInviteForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const token = useSearchParams().get('token') ?? '';
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const { data: invite, error: inviteError, isLoading } = useQuery({
    queryKey: ['invite', token],
    queryFn: () => authApi.inviteInfo(token),
    enabled: !!token,
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: () => authApi.acceptInvite({ token, name: name.trim(), password }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['session'] });
      router.replace('/');
    },
    onError: (e) => setFormError(e instanceof ApiError ? e.message : 'Falha ao aceitar o convite'),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (password.length < 8) {
      setFormError('A senha deve ter ao menos 8 caracteres');
      return;
    }
    if (password !== confirm) {
      setFormError('As senhas não conferem');
      return;
    }
    mutation.mutate();
  }

  if (!token || inviteError instanceof ApiError) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Convite inválido</AlertTitle>
        <AlertDescription>
          {inviteError instanceof ApiError
            ? inviteError.message
            : 'Use o link enviado por e-mail.'}{' '}
          Peça um novo convite ao administrador da imobiliária ou{' '}
          <Link href="/login" className="underline">
            faça login
          </Link>{' '}
          se já tem conta.
        </AlertDescription>
      </Alert>
    );
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Validando convite…</p>;

  return (
    <form onSubmit={submit} className="space-y-4">
      {invite && (
        <Alert>
          <AlertDescription>
            Convite para <strong>{invite.email}</strong>
            {invite.tenantName ? (
              <>
                {' '}
                na imobiliária <strong>{invite.tenantName}</strong>
              </>
            ) : null}
            .
          </AlertDescription>
        </Alert>
      )}
      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{formError}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="ai-name">Seu nome</Label>
        <Input id="ai-name" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ai-password">Senha</Label>
        <Input
          id="ai-password"
          type="password"
          required
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="ai-confirm">Confirmar senha</Label>
        <Input
          id="ai-confirm"
          type="password"
          required
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={mutation.isPending || !name.trim()}>
        {mutation.isPending ? 'Ativando…' : 'Aceitar convite e entrar'}
      </Button>
    </form>
  );
}

export default function AcceptInvitePage() {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Aceitar convite</CardTitle>
          <CardDescription>Crie sua senha para acessar o painel.</CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<p className="text-sm text-muted-foreground">Carregando…</p>}>
            <AcceptInviteForm />
          </Suspense>
        </CardContent>
      </Card>
    </div>
  );
}
