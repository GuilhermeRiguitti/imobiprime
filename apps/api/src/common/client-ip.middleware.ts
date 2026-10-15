import { Injectable, type NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Response } from 'express';
import { resolveClientIp, type RequestWithClientIp } from './client-ip';

/** Resolve o IP do visitante uma vez por request (antes dos guards). ADR-027. */
@Injectable()
export class ClientIpMiddleware implements NestMiddleware {
  private readonly siteSecret: string;

  constructor(config: ConfigService) {
    this.siteSecret = config.get<string>('site.apiSecret', '');
  }

  use(req: RequestWithClientIp, _res: Response, next: NextFunction) {
    req.clientIp = resolveClientIp(req, this.siteSecret);
    next();
  }
}
