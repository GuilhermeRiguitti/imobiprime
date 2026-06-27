'use client';

import Link from 'next/link';
import { usePermissions } from '@/hooks/use-permissions';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Can } from '@/components/can';
import type { Permission } from '@/lib/permissions';

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Can permission="property.view">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Imóveis</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              Cadastre e gerencie os imóveis exibidos na sua vitrine pública.
            </p>
            <Button asChild>
              <Link href="/dashboard/properties">Gerenciar</Link>
            </Button>
          </CardContent>
        </Card>
      </Can>

      <Can permission="branding.edit">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Marca & Site</CardTitle>
          </CardHeader>
          <CardContent className="flex items-center justify-between gap-4">
            <p className="text-sm text-muted-foreground">
              Personalize cores, fontes, logos e banners da sua vitrine pública.
            </p>
            <Button asChild>
              <Link href="/dashboard/branding">Personalizar</Link>
            </Button>
          </CardContent>
        </Card>
      </Can>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">O que seu cargo permite</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
            <PermRow label="Gerenciar equipe" perm="team.manage" />
            <PermRow label="Billing / assinatura" perm="billing.manage" />
            <PermRow label="Domínios" perm="domains.manage" />
            <PermRow label="Editar marketing / SEO" perm="marketing.edit" />
            <PermRow label="Editar branding" perm="branding.edit" />
            <PermRow label="Criar / editar imóvel" perm="property.create" />
            <PermRow label="Remover imóvel" perm="property.delete" />
            <PermRow label="Gerenciar leads" perm="lead.manage" />
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function PermRow({ label, perm }: { label: string; perm: Permission }) {
  const { can } = usePermissions();
  const ok = can(perm);
  return (
    <li className={ok ? 'text-emerald-600' : 'text-muted-foreground'}>
      {ok ? '✓' : '✕'} {label}
    </li>
  );
}
