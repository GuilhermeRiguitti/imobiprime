import { Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { RequestWithClientIp } from '../client-ip';

/**
 * Rate limit por IP do VISITANTE, não do servidor do site (ADR-027). Sem isto
 * o limite de uma rota pública vira um teto somado de todos os clientes.
 */
@Injectable()
export class ClientIpThrottlerGuard extends ThrottlerGuard {
  protected async getTracker(req: Record<string, unknown>): Promise<string> {
    const r = req as unknown as RequestWithClientIp;
    return r.clientIp ?? r.ip ?? 'unknown';
  }
}
