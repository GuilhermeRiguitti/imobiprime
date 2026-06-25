import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { SessionService } from '../session/session.service';
import { PrismaService } from '../../prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * Guard de autenticação GLOBAL (registrado via APP_GUARD).
 * Secure-by-default: toda rota exige sessão válida, exceto as marcadas com @Public().
 *
 * Resolve o usuário a partir do cookie de sessão (iron-session), confirma que ele
 * ainda existe e não foi removido (soft-delete), e injeta req.user.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();

    const session = await this.sessions.get(req, res);
    if (!session.userId) {
      throw new UnauthorizedException('Sessão ausente ou inválida');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: session.userId, deletedAt: null },
      select: { id: true, email: true },
    });

    if (!user) {
      // Usuário removido/inativo: destrói o cookie órfão.
      session.destroy();
      throw new UnauthorizedException('Sessão inválida');
    }

    const authedReq = req as Request & {
      user: { userId: string; email: string };
      activeTenantId?: string;
    };
    authedReq.user = { userId: user.id, email: user.email };
    // Disponibiliza a seleção de tenant da sessão para o TenantGuard.
    authedReq.activeTenantId = session.activeTenantId;
    return true;
  }
}
