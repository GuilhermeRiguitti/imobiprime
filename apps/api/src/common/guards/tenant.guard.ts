import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { Role } from '../../contracts';
import { PrismaService } from '../../prisma/prisma.service';
import { billingAccess, type BillingAccess } from '../billing-access';
import { BILLING_EXEMPT_KEY } from '../decorators/billing-exempt.decorator';

type AuthedRequest = Request & {
  user?: { userId: string; email: string };
  activeTenantId?: string;
  membership?: { tenantId: string; role: Role };
  billing?: BillingAccess;
};

/**
 * Resolve o TENANT da requisição e confirma que o usuário autenticado é membro.
 *
 * Fonte primária do tenant: o SUBDOMÍNIO (header Origin → tabela Domain).
 * Ex.: Origin "https://centralimoveis.imobimaster.com.br" → Domain → tenantId.
 * Fallback: header x-tenant-id (Swagger, server-to-server, dev local).
 *
 * Segurança: Origin/header são apenas SELETORES de tenant. O gate real é o
 * Membership — um usuário só acessa um tenant onde tem vínculo, então mesmo um
 * Origin/header forjado (cliente não-browser) não concede acesso cruzado (anti-IDOR).
 * Anexa request.membership = { tenantId, role }.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  private readonly graceDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
    config: ConfigService,
  ) {
    this.graceDays = config.get<number>('billing.graceDays', 7);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>();
    const user = request.user;
    if (!user) throw new ForbiddenException('Usuário não autenticado');

    const tenantId = await this.resolveTenantId(request);
    if (!tenantId) {
      throw new ForbiddenException('Tenant não identificado (subdomínio/origem inválido)');
    }

    const membership = await this.prisma.membership.findUnique({
      where: { userId_tenantId: { userId: user.userId, tenantId } },
      include: { tenant: { select: { status: true, pastDueSince: true } } },
    });

    if (!membership) {
      throw new ForbiddenException('Você não é membro deste tenant');
    }

    // Estado de billing (ADR-024): mesma função usada pela API pública e pelo /auth/me.
    const billing = billingAccess(membership.tenant, this.graceDays);
    if (billing.access === 'blocked') {
      throw new ForbiddenException('Tenant inativo ou suspenso');
    }
    if (billing.access === 'locked') {
      const exempt = this.reflector.getAllAndOverride<boolean>(BILLING_EXEMPT_KEY, [
        context.getHandler(),
        context.getClass(),
      ]);
      if (!exempt) {
        // 402 + code: o admin reconhece e leva o usuário para a assinatura.
        throw new HttpException(
          {
            statusCode: HttpStatus.PAYMENT_REQUIRED,
            code: 'BILLING_LOCKED',
            message: 'Pagamento pendente. Regularize a assinatura para voltar a usar o painel.',
          },
          HttpStatus.PAYMENT_REQUIRED,
        );
      }
    }

    request.membership = { tenantId, role: membership.role as Role };
    request.billing = billing;
    return true;
  }

  private async resolveTenantId(req: AuthedRequest): Promise<string | undefined> {
    // 1) Subdomínio via Origin (fonte verificada pelo browser).
    const origin = req.headers['origin'];
    if (typeof origin === 'string' && origin.length > 0) {
      try {
        const hostname = new URL(origin).hostname;
        const domain = await this.prisma.domain.findUnique({
          where: { hostname },
          select: { tenantId: true, status: true },
        });
        if (domain && domain.status === 'ACTIVE') return domain.tenantId;
      } catch {
        // Origin malformado — segue para os próximos.
      }
    }

    // 2) Seleção do picker pós-login, guardada na sessão (admin host único).
    if (req.activeTenantId) return req.activeTenantId;

    // 3) Fallback: header explícito (Swagger / server-to-server / dev local).
    const header = req.headers['x-tenant-id'];
    return typeof header === 'string' && header.length > 0 ? header : undefined;
  }
}
