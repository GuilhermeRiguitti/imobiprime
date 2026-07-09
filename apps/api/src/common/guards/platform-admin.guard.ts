import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Restringe rotas /platform/* a operadores da PLATAFORMA (User.isPlatformAdmin).
 * Roda após o AuthGuard global (req.user já resolvido). A flag é lida do banco
 * a cada request — revogação tem efeito imediato, sem depender da sessão.
 */
@Injectable()
export class PlatformAdminGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context
      .switchToHttp()
      .getRequest<Request & { user?: { userId: string } }>();

    const userId = req.user?.userId;
    if (!userId) throw new ForbiddenException('Acesso restrito à plataforma');

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { isPlatformAdmin: true },
    });

    if (!user?.isPlatformAdmin) {
      throw new ForbiddenException('Acesso restrito à plataforma');
    }
    return true;
  }
}
