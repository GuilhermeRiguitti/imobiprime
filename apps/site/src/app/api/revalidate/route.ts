import { revalidatePath } from 'next/cache';
import { NextResponse, type NextRequest } from 'next/server';

/**
 * Webhook de revalidação ISR chamado pela API (RevalidateService) quando
 * branding/imóvel/marketing mudam. Protegido por segredo compartilhado
 * (REVALIDATE_SECRET nos dois lados).
 */
export async function POST(request: NextRequest) {
  const secret = process.env.REVALIDATE_SECRET ?? '';
  const provided = request.headers.get('x-revalidate-secret') ?? '';

  if (!secret || provided !== secret) {
    return NextResponse.json({ revalidated: false }, { status: 401 });
  }

  // Conteúdo do tenant afeta layout (branding) e todas as páginas — revalida tudo.
  revalidatePath('/', 'layout');

  return NextResponse.json({ revalidated: true, at: new Date().toISOString() });
}
