import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { AddDomainInput } from '../../contracts';

@Injectable()
export class DomainsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(tenantId: string) {
    return this.prisma.domain.findMany({
      where: { tenantId },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });
  }

  async add(tenantId: string, dto: AddDomainInput, actorId: string) {
    const existing = await this.prisma.domain.findUnique({
      where: { hostname: dto.hostname },
    });
    if (existing) throw new ConflictException('Domínio já cadastrado');

    const domain = await this.prisma.domain.create({
      data: { tenantId, hostname: dto.hostname, status: 'PENDING' },
    });

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'domain.added', target: dto.hostname },
    });

    return domain;
  }

  async verify(tenantId: string, id: string) {
    const domain = await this.prisma.domain.findUnique({ where: { id } });
    if (!domain || domain.tenantId !== tenantId) throw new NotFoundException('Domínio não encontrado');

    // TODO: integrar com Cloudflare for SaaS para verificar CNAME
    // Por ora, atualizar status para VERIFYING
    return this.prisma.domain.update({
      where: { id },
      data: { status: 'VERIFYING' },
    });
  }

  async remove(tenantId: string, id: string, actorId: string) {
    const domain = await this.prisma.domain.findUnique({ where: { id } });
    if (!domain || domain.tenantId !== tenantId) throw new NotFoundException('Domínio não encontrado');
    if (domain.isPrimary) throw new ForbiddenException('Não é possível remover o domínio principal');

    await this.prisma.domain.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'domain.removed', target: domain.hostname },
    });
  }
}
