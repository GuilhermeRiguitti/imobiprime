export type Role = 'ADMIN' | 'MODERADOR' | 'EDITOR' | 'MARKETING';

export type TenantStatus = 'PENDING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'SUSPENDED';

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
}

export interface Membership {
  tenantId: string;
  slug: string;
  name: string;
  status: TenantStatus;
  role: Role;
}

export interface ActiveTenant {
  tenantId: string;
  slug: string;
  name: string;
  role: Role;
}

/** Resposta de GET /auth/me — bootstrap da sessão. */
export interface SessionProfile {
  user: SessionUser | null;
  memberships: Membership[];
  activeTenant: ActiveTenant | null;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface OnboardingValidation {
  valid: boolean;
  email: string;
  expiresAt: string;
}

export interface CompleteOnboardingInput {
  token: string;
  name: string;
  password: string;
  slug: string;
  tenantName: string;
  primaryColor?: string;
}
