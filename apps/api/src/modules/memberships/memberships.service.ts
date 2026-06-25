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
    actorRole: string,
  ) {
    const membership = await this.prisma.membership.findUnique({
      where: { id: membershipId },
    });
    if (!membership || membership.tenantId !== tenantId) {
      throw new NotFoundException('Membro não encontrado');
    }
    if (membership.role === 'OWNER') {
      throw new ForbiddenException('Não é possível alterar o role do OWNER');
    }
    if (dto.role === 'OWNER' && actorRole !== 'OWNER') {
      throw new ForbiddenException('Apenas o OWNER pode transferir a propriedade');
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
    if (membership.role === 'OWNER') {
      throw new ForbiddenException('Não é possível remover o OWNER');
    }
    if (membership.userId === actorId) {
      throw new ForbiddenException('Use a rota de sair do tenant para se remover');
    }

    await this.prisma.membership.delete({ where: { id: membershipId } });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'membership.removed', target: membershipId },
    });
  }
}
