import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { InviteMemberInput, UpdateMemberRoleInput } from '../../contracts';

@Injectable()
export class MembershipsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(tenantId: string) {
    return this.prisma.membership.findMany({
      where: { tenantId },
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async invite(tenantId: string, dto: InviteMemberInput, actorId: string) {
    let user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    if (!user) {
      // Cria usuário sem senha — ele definirá via convite/link de reset
      user = await this.prisma.user.create({
        data: { email: dto.email },
      });
    }

    const existing = await this.prisma.membership.findUnique({
      where: { userId_tenantId: { userId: user.id, tenantId } },
    });
    if (existing) throw new ConflictException('Usuário já é membro deste tenant');

    const membership = await this.prisma.membership.create({
      data: { userId: user.id, tenantId, role: dto.role },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'membership.invited',
        target: dto.email,
        metadata: { role: dto.role },
      },
    });

    return membership;
  }

  async updateRole(
    tenantId: string,
    membershipId: string,
    dto: UpdateMemberRoleInput,
    actorId: string,
  ) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
    });
    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membro não encontrado');
    }
    // Impede rebaixar o último ADMIN (deixaria o tenant sem acesso total).
    if (membership.role === 'ADMIN' && dto.role !== 'ADMIN') {
      await this.ensureNotLastAdmin(tenantId);
    }

    const updated = await this.prisma.membership.update({
      where: { id: membershipId },
      data: { role: dto.role },
      include: { user: { select: { id: true, email: true, name: true } } },
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'membership.role_updated',
        target: membershipId,
        metadata: { from: membership.role, to: dto.role },
      },
    });

    return updated;
  }

  async remove(tenantId: string, membershipId: string, actorId: string) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
    });
    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membro não encontrado');
    }
    if (membership.userId === actorId) {
      throw new ForbiddenException('Use a rota de sair do tenant para se remover');
    }
    if (membership.role === 'ADMIN') {
      await this.ensureNotLastAdmin(tenantId);
    }

    await this.prisma.membership.delete({ where: { id: membershipId } });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'membership.removed', target: membershipId },
    });
  }

  /** Garante que sempre reste ao menos um ADMIN no tenant. */
  private async ensureNotLastAdmin(tenantId: string) {
    const admins = await this.prisma.membership.count({
      where: { tenantId, role: 'ADMIN' },
    });
    if (admins <= 1) {
      throw new ForbiddenException('O tenant precisa de ao menos um ADMIN');
    }
  }
}
