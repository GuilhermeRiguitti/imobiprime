import { NextResponse, type NextRequest } from 'next/server';

/**
 * Redirect 301 para o host canônico do tenant (doc 06 §6).
 *
 * Um tenant responde em vários hostnames: o subdomínio da plataforma e N
 * domínios próprios. Quando o ADMIN escolhe um domínio próprio como principal,
 * os demais passam a redirecionar para ele — assim o Google indexa um único
 * endereço e o link antigo (subdomínio) continua funcionando.
 *
 * Decisões:
 * - Só GET/HEAD: redirecionar POST quebraria server actions (form de lead).
 * - Fail-open: API lenta/fora do ar ou host desconhecido = segue sem redirect.
 *   O redirect é otimização de SEO; nunca pode derrubar o site.
 * - Cache em memória por instância (TTL curto). O middleware roda a cada
 *   request e não tem o Data Cache do Next; sem isso seria 1 chamada à API por
 *   página. Trocar o principal leva até CACHE_TTL_MS para refletir aqui.
 */

const API_URL = process.env.API_URL ?? 'http://localhost:3001/api/v1';
const CACHE_TTL_MS = 60_000;
const LOOKUP_TIMEOUT_MS = 1_500;
const MAX_CACHE_ENTRIES = 1_000;

const cache = new Map<string, { canonicalHost: string | null; expiresAt: number }>();

function requestHost(req: NextRequest): string {
  const raw = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  return raw.split(',')[0].split(':')[0].trim().toLowerCase();
}

function isLocal(hostname: string): boolean {
  return !hostname || hostname === 'localhost' || hostname.startsWith('127.');
}

async function lookupCanonicalHost(hostname: string): Promise<string | null> {
  const now = Date.now();
  const hit = cache.get(hostname);
  if (hit && hit.expiresAt > now) return hit.canonicalHost;

  let canonicalHost: string | null = null;
  try {
    const res = await fetch(
      `${API_URL}/public/canonical-host?host=${encodeURIComponent(hostname)}`,
      { signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS) },
    );
    if (res.ok) {
      const body = (await res.json()) as { canonicalHost?: unknown };
      if (typeof body.canonicalHost === 'string') canonicalHost = body.canonicalHost.toLowerCase();
    } else if (res.status !== 404) {
      // Erro da API (5xx, 429): não guarda, tenta de novo no próximo request.
      return null;
    }
  } catch {
    return null; // timeout/rede: fail-open sem cachear
  }

  // Mapa limitado: hostnames arbitrários no header Host não podem crescer a
  // memória sem fim. Descartar o mais antigo basta — é só cache.
  if (cache.size >= MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(hostname, { canonicalHost, expiresAt: now + CACHE_TTL_MS });
  return canonicalHost;
}

export async function middleware(req: NextRequest) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return NextResponse.next();

  const hostname = requestHost(req);
  if (isLocal(hostname)) return NextResponse.next();

  const canonicalHost = await lookupCanonicalHost(hostname);
  if (!canonicalHost || canonicalHost === hostname) return NextResponse.next();

  const target = new URL(req.nextUrl.pathname + req.nextUrl.search, `https://${canonicalHost}`);
  return NextResponse.redirect(target, 301);
}

export const config = {
  // Fora: assets do Next e rotas internas (/api/revalidate é chamada pela API
  // no host do site e não pode ser redirecionada).
  matcher: ['/((?!_next/|api/).*)'],
};
