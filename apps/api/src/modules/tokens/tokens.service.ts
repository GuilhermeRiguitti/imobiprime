import { Injectable, BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';

export type ActionTokenType = 'invite' | 'password_reset';

const TTL_HOURS: Record<ActionTokenType, number> = {
  invite: 7 * 24,
  password_reset: 1,
};

/**
 * Tokens de uso único para ações fora de sessão (convite, reset de senha).
 * Mesmo padrão do OnboardingToken: randomBytes(32).hex + expiração + usedAt.
 */
@Injectable()
export class TokensService {
  constructor(private readonly prisma: PrismaService) {}

  async create(type: ActionTokenType, userId: string, tenantId?: string) {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + TTL_HOURS[type]);

    // Invalida tokens anteriores do mesmo tipo — só o link mais recente vale.
    await this.prisma.actionToken.updateMany({
      where: { userId, type, usedAt: null },
      data: { usedAt: new Date() },
    });

    await this.prisma.actionToken.create({
      data: { token, type, userId, tenantId, expiresAt },
    });

    return { token, expiresAt };
  }

  /** Valida sem consumir (para a tela do frontend exibir o e-mail/tenant). */
  async validate(token: string, type: ActionTokenType) {
    const record = await this.prisma.actionToken.findUnique({
      where: { token },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    if (!record || record.type !== type) throw new BadRequestException('Token inválido');
    if (record.usedAt) throw new BadRequestException('Token já utilizado');
    if (record.expiresAt < new Date()) throw new BadRequestException('Token expirado');

    return record;
  }

  /** Valida e marca como usado (chamar dentro do fluxo que efetiva a ação). */
  async consume(token: string, type: ActionTokenType) {
    const record = await this.validate(token, type);
    await this.prisma.actionToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });
    return record;
  }
}
