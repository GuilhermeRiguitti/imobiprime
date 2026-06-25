/**
 * Dados persistidos no cookie de sessão (criptografado via iron-session).
 * Mantenha o payload mínimo: apenas o identificador do usuário.
 * Tenant e role são resolvidos por request (TenantGuard) a partir do header
 * x-tenant-id + Membership — nunca confie em tenant/role vindos do cookie.
 */
export interface SessionData {
  userId?: string;
  /**
   * Tenant ativo escolhido no picker pós-login (admin.imobimaster.com.br).
   * É apenas a SELEÇÃO de UI — a permissão (role) é sempre revalidada por request
   * via Membership. Nunca guardamos role no cookie.
   */
  activeTenantId?: string;
}
