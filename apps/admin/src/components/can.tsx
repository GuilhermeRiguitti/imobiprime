'use client';

import type { ReactNode } from 'react';
import { usePermissions } from '@/hooks/use-permissions';
import type { Permission } from '@/lib/permissions';

/**
 * Renderiza `children` só se a role ativa tiver a permissão. UX apenas —
 * a barreira real está na API (RolesGuard). Ex.: <Can permission="property.delete">...</Can>
 */
export function Can({
  permission,
  children,
  fallback = null,
}: {
  permission: Permission;
  children: ReactNode;
  fallback?: ReactNode;
}) {
  const { can } = usePermissions();
  return <>{can(permission) ? children : fallback}</>;
}
