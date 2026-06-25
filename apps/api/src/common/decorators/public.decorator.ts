import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marca uma rota como pública (sem autenticação).
 * O AuthGuard global é secure-by-default: TUDO exige sessão, exceto rotas
 * explicitamente marcadas com @Public(). Isso evita esquecer de proteger uma rota.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
