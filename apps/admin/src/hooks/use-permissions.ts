'use client';

import { useSession } from './use-session';
import { can, type Permission } from '@/lib/permissions';
import type { Role } from '@/types';

/** Permissões derivadas da role no tenant ATIVO. Lembre: é só UX; a API decide. */
export function usePermissions() {
  const { data } = useSession();
  const role: Role | null = data?.activeTenant?.role ?? null;

  return {
    role,
    can: (permission: Permission) => can(role, permission),
  };
}
