import { api } from '@/lib/api-client';
import type { OnboardingValidation, CompleteOnboardingInput } from '@/types';

export const onboardingApi = {
  validate: (token: string) =>
    api.get<OnboardingValidation>(`/onboarding/validate?token=${encodeURIComponent(token)}`),

  complete: (input: CompleteOnboardingInput) =>
    api.post<{
      tenant: { id: string; slug: string; name: string; status: string };
      user: { id: string; email: string; name: string };
    }>('/onboarding/complete', input),

  /** DEV: simula o checkout da Stripe e devolve a URL de onboarding. */
  mockCheckout: (email: string) =>
    api.post<{ tenantId: string; token: string; onboardingUrl: string; expiresAt: string }>(
      '/onboarding/dev/mock-checkout',
      { email },
    ),
};
