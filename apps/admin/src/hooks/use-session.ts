'use client';

import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/lib/api/auth';

/**
 * Estado da sessão (GET /auth/me). Lança ApiError(401) se não autenticado —
 * os consumidores tratam o redirecionamento para /login.
 */
export function useSession() {
  return useQuery({
    queryKey: ['session'],
    queryFn: authApi.me,
    retry: false,
  });
}
