'use client';

import { Suspense, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { onboardingSchema, type OnboardingFormValues } from '@/lib/yup-schemas';
import { onboardingApi } from '@/lib/api/onboarding';
import { ApiError } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}

function OnboardingInner() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const router = useRouter();
  const qc = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);

  const validation = useQuery({
    queryKey: ['onboarding', token],
    queryFn: () => onboardingApi.validate(token),
    enabled: token.length > 0,
    retry: false,
  });

  const form = useForm<OnboardingFormValues>({
    resolver: yupResolver(onboardingSchema),
    defaultValues: {
      name: '',
      tenantName: '',
      slug: '',
      password: '',
      confirmPassword: '',
      primaryColor: '#2563eb',
    },
  });

  const mutation = useMutation({
    mutationFn: (v: OnboardingFormValues) =>
      onboardingApi.complete({
        token,
        name: v.name,
        password: v.password,
        slug: v.slug,
        tenantName: v.tenantName,
        primaryColor: v.primaryColor,
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['session'] });
      router.replace('/');
    },
    onError: (e) => setFormError(e instanceof ApiError ? e.message : 'Falha ao concluir o cadastro'),
  });

  if (!token) {
    return (
      <Centered>
        <Alert variant="destructive">
          <AlertDescription>Link inválido: token ausente.</AlertDescription>
        </Alert>
      </Centered>
    );
  }
  if (validation.isLoading) {
    return <Centered>Validando convite…</Centered>;
  }
  if (validation.error) {
    return (
      <Centered>
        <Alert variant="destructive">
          <AlertDescription>
            {validation.error instanceof ApiError
              ? validation.error.message
              : 'Token inválido ou expirado.'}
          </AlertDescription>
        </Alert>
      </Centered>
    );
  }

  return (
    <Centered>
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Ative sua conta</CardTitle>
          <CardDescription>
            Convite para <strong>{validation.data?.email}</strong>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              className="space-y-4"
              onSubmit={form.handleSubmit((v) => {
                setFormError(null);
                mutation.mutate(v);
              })}
            >
              {formError && (
                <Alert variant="destructive">
                  <AlertDescription>{formError}</AlertDescription>
                </Alert>
              )}

              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Seu nome</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tenantName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Nome da imobiliária</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="slug"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Endereço (slug)</FormLabel>
                    <FormControl>
                      <Input placeholder="centralimoveis" {...field} />
                    </FormControl>
                    <FormDescription>vira seu-slug.imobimaster.com.br</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Senha</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirmar senha</FormLabel>
                    <FormControl>
                      <Input type="password" autoComplete="new-password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="primaryColor"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Cor primária da marca</FormLabel>
                    <FormControl>
                      <Input type="color" className="h-10 w-20 p-1" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <Button type="submit" className="w-full" disabled={mutation.isPending}>
                {mutation.isPending ? 'Concluindo…' : 'Ativar conta'}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </Centered>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<Centered>Carregando…</Centered>}>
      <OnboardingInner />
    </Suspense>
  );
}
