import { Injectable, Logger, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getIronSession, type IronSession, type SessionOptions } from 'iron-session';
import type { Request, Response } from 'express';
import type { SessionData } from './session.types';

/**
 * Wrapper sobre o iron-session. Centraliza as opções do cookie e a leitura/escrita
 * da sessão a partir de req/res do Express.
 *
 * Cookie: httpOnly + secure (prod) + sameSite=lax. Em produção é escopado no
 * domínio raiz (.imobimaster.com.br) para ser compartilhado entre api/app/landing.
 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  private readonly options: SessionOptions;

  constructor(config: ConfigService) {
    const isProd = config.get<string>('nodeEnv') === 'production';
    let secret = config.get<string>('session.secret', '');

    if (!secret || secret.length < 32) {
      if (isProd) {
        // Falha no boot: nunca subir produção com segredo de sessão fraco/ausente.
        throw new InternalServerErrorException(
          'SESSION_SECRET ausente ou com menos de 32 caracteres — obrigatório em produção.',
        );
      }
      this.logger.warn(
        'SESSION_SECRET ausente/curto — usando segredo de DESENVOLVIMENTO. Defina SESSION_SECRET (>=32 chars).',
      );
      secret = 'dev-only-insecure-session-secret-change-me-please';
    }

    const ttl = config.get<number>('session.ttl', 604800);

    this.options = {
      password: secret,
      cookieName: config.get<string>('session.cookieName', 'imobimaster_session'),
      ttl,
      cookieOptions: {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/',
        domain: isProd ? config.get<string>('session.cookieDomain') : undefined,
        // maxAge alinhado ao ttl (iron-session já cuida da expiração do conteúdo).
        maxAge: ttl === 0 ? undefined : ttl,
      },
    };
  }

  /** Lê (ou inicializa) a sessão a partir de req/res. */
  get(req: Request, res: Response): Promise<IronSession<SessionData>> {
    return getIronSession<SessionData>(req, res, this.options);
  }
}
