import { api } from '@/lib/api-client';
import type { Role, TeamMember } from '@/types';

/** Equipe do tenant ativo. Mutações exigem ADMIN (RolesGuard na API). */
export const teamApi = {
  list: () => api.get<TeamMember[]>('/memberships'),
  invite: (input: { email: string; role: Role }) =>
    api.post<TeamMember>('/memberships/invite', input),
  updateRole: (membershipId: string, role: Role) =>
    api.patch<TeamMember>(`/memberships/${membershipId}/role`, { role }),
  remove: (membershipId: string) => api.del<void>(`/memberships/${membershipId}`),
};
