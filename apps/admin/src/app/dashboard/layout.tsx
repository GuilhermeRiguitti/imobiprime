'use client';

import { useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/hooks/use-session';
import { usePermissions } from '@/hooks/use-permissions';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api-client';
import { ROLE_LABELS, type Permission } from '@/lib/permissions';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type NavItem = { href: string; label: string; permission?: Permission };

const NAV: NavItem[] = [
  { href: '/dashboard', label: 'Visão geral' },
  { href: '/dashboard/properties', label: 'Imóveis', permission: 'property.view' },
  { href: '/dashboard/leads', label: 'Leads', permission: 'lead.view' },
  { href: '/dashboard/branding', label: 'Marca & Site', permission: 'branding.edit' },
  { href: '/dashboard/marketing', label: 'Marketing & SEO', permission: 'marketing.view' },
  { href: '/dashboard/team', label: 'Equipe', permission: 'team.manage' },
  { href: '/dashboard/domains', label: 'Domínios', permission: 'domains.manage' },
  { href: '/dashboard/billing', label: 'Assinatura', permission: 'billing.manage' },
  { href: '/dashboard/settings', label: 'Configurações', permission: 'tenant.config' },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const qc = useQueryClient();
  const { data, error, isLoading } = useSession();
  const { role, can } = usePermissions();

  useEffect(() => {
    if (isLoading) return;
    if (error instanceof ApiError && error.isUnauthorized) {
      router.replace('/login');
      return;
    }
    if (data && !data.activeTenant) router.replace('/');
  }, [isLoading, error, data, router]);

  const logout = useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['session'] });
      router.replace('/login');
    },
  });

  if (isLoading || !data?.activeTenant) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        Carregando…
      </div>
    );
  }

  const items = NAV.filter((item) => !item.permission || can(item.permission));

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          <div>
            <h1 className="text-lg font-bold leading-tight">{data.activeTenant.name}</h1>
            <p className="text-xs text-muted-foreground">
              {data.user?.email} · {role ? ROLE_LABELS[role] : '—'}
            </p>
          </div>
          <div className="flex gap-2">
            {data.user?.isPlatformAdmin && (
              <Button variant="outline" size="sm" onClick={() => router.push('/platform')}>
                Plataforma
              </Button>
            )}
            {data.memberships.length > 1 && (
              <Button variant="outline" size="sm" onClick={() => router.push('/select-tenant')}>
                Trocar imobiliária
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => logout.mutate()}
              disabled={logout.isPending}
            >
              Sair
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-6xl gap-6 px-6 py-6">
        <aside className="w-48 shrink-0">
          <nav className="space-y-1">
            {items.map((item) => {
              const active =
                item.href === '/dashboard'
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'block rounded-md px-3 py-2 text-sm transition-colors',
                    active
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
