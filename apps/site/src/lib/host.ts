import { headers } from 'next/headers';

/**
 * Resolve o "host" que identifica o tenant para a API pública.
 * - Produção: hostname real (subdomínio `{slug}.imobimaster.com.br` ou domínio custom).
 * - Dev (localhost): usa `SITE_DEV_TENANT` (slug), pois localhost não resolve subdomínio.
 *
 * A API (`/public/*`) aceita hostname OU slug, então qualquer um funciona.
 */
export function getSiteHost(): string {
  const h = headers();
  const raw = h.get('x-forwarded-host') ?? h.get('host') ?? '';
  const hostname = raw.split(':')[0].trim().toLowerCase();

  const isLocal = !hostname || hostname === 'localhost' || hostname.startsWith('127.');
  if (isLocal) {
    return (process.env.SITE_DEV_TENANT ?? '').trim();
  }
  return hostname;
}
