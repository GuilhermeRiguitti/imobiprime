import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import { isIP } from 'net';
import { timingSafeEqual } from 'crypto';
import type { Request } from 'express';

/**
 * IP do visitante — ADR-027.
 *
 * As chamadas públicas do site (lead, pedido LGPD) passam por server actions:
 * para a API, o remetente é o SERVIDOR do site, igual para todos os
 * visitantes de todos os tenants. Sem isto, o throttle por IP vira um teto
 * global da plataforma (o 31º lead da hora, somando todos os clientes, levava
 * 429) e o ConsentRecord gravava o IP do servidor — prova de consentimento
 * inútil.
 *
 * O site repassa o IP real em `x-client-ip`, autenticado por `x-site-secret`
 * (SITE_API_SECRET). Sem o segredo correto o header é ignorado: um cliente
 * qualquer não escolhe o próprio IP para driblar o rate limit.
 */
export const CLIENT_IP_HEADER = 'x-client-ip';
export const SITE_SECRET_HEADER = 'x-site-secret';

export type RequestWithClientIp = Request & { clientIp?: string };

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}

export function resolveClientIp(req: Request, siteSecret: string): string {
  const fallback = req.ip ?? req.socket?.remoteAddress ?? 'unknown';
  if (!siteSecret) return fallback;

  const secret = req.headers[SITE_SECRET_HEADER];
  const forwarded = req.headers[CLIENT_IP_HEADER];
  if (typeof secret !== 'string' || typeof forwarded !== 'string') return fallback;
  if (!safeEqual(secret, siteSecret)) return fallback;

  const ip = forwarded.trim();
  return isIP(ip) ? ip : fallback;
}

/** Substitui `@Ip()` nas rotas chamadas pelo site. Preenchido pelo ClientIpMiddleware. */
export const ClientIp = createParamDecorator((_data: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<RequestWithClientIp>();
  return req.clientIp ?? req.ip;
});
