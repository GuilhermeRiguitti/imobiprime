// Só servidor: lê headers() e SITE_API_SECRET (nunca importar em client component).
import { headers } from 'next/headers';

/**
 * Headers que identificam o VISITANTE nas chamadas server-side à API (ADR-027).
 *
 * Server action chama a API a partir do servidor do site; sem repassar isto,
 * a API vê o mesmo IP e o mesmo user-agent (Node) para todo mundo — o rate
 * limit das rotas públicas vira um teto da plataforma inteira e o
 * ConsentRecord guarda dados que não provam nada.
 *
 * O IP só é aceito pela API junto com SITE_API_SECRET (mesmo valor nos dois
 * apps); sem o segredo, ela ignora `x-client-ip` e usa o IP da conexão.
 */
export function visitorHeaders(): Record<string, string> {
  const h = headers();
  const out: Record<string, string> = {};

  // Vercel preenche x-real-ip / x-forwarded-for com o IP do cliente.
  const ip = h.get('x-real-ip') ?? h.get('x-forwarded-for')?.split(',')[0]?.trim();
  const secret = process.env.SITE_API_SECRET;
  if (ip && secret) {
    out['x-client-ip'] = ip;
    out['x-site-secret'] = secret;
  }

  const ua = h.get('user-agent');
  if (ua) out['user-agent'] = ua.slice(0, 512);
  return out;
}
