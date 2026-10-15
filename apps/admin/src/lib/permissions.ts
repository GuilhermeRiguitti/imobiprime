import type { Role } from '@/types';

/**
 * Permissões da UI. ESPELHA a matriz de RBAC do backend (docs/10-security.md).
 *
 * ⚠️ SEGURANÇA: isto é APENAS UX (esconder/desabilitar botões). NUNCA é a barreira
 * de segurança — quem autoriza de verdade é a API (RolesGuard + TenantGuard +
 * checagem de tenantId por recurso). Um usuário que burle o front continua barrado
 * no servidor. Mantenha esta tabela em sincronia com os @Roles dos controllers.
 */
export type Permission =
  | 'team.manage'
  | 'billing.manage'
  | 'domains.manage'
  | 'tenant.config'
  | 'branding.edit'
  | 'marketing.edit'
  | 'marketing.view'
  | 'property.create'
  | 'property.edit'
  | 'property.delete'
  | 'property.view'
  | 'lead.view'
  | 'lead.manage'
  | 'lead.delete'
  | 'privacy.manage';

const ADMIN_ALL: Permission[] = [
  'team.manage',
  'billing.manage',
  'domains.manage',
  'tenant.config',
  'branding.edit',
  'marketing.edit',
  'marketing.view',
  'property.create',
  'property.edit',
  'property.delete',
  'property.view',
  'lead.view',
  'lead.manage',
  'lead.delete',
  // LGPD: pedidos de titular — só ADMIN (mesma linha "Leads — remover (LGPD)" do doc 10).
  'privacy.manage',
];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  ADMIN: ADMIN_ALL,
  MODERADOR: [
    'marketing.view',
    'property.create',
    'property.edit',
    'property.delete',
    'property.view',
    'lead.view',
    'lead.manage',
  ],
  EDITOR: ['property.create', 'property.edit', 'property.view', 'lead.view'],
  MARKETING: [
    'branding.edit',
    'marketing.edit',
    'marketing.view',
    'property.view',
    'lead.view',
    'lead.manage',
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrador',
  MODERADOR: 'Moderador',
  EDITOR: 'Editor',
  MARKETING: 'Marketing',
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}
