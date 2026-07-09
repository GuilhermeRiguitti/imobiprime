import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CloudflareService } from './cloudflare.service';
import type { AddDomainInput } from '../../contracts';

@Injectable()
export class DomainsService {
  private readonly logger = new Logger(DomainsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudflare: CloudflareService,
  ) {}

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

    let domain = await this.prisma.domain.create({
      data: { tenantId, hostname: dto.hostname, status: 'PENDING' },
    });

    // Registra o custom hostname na Cloudflare (no-op sem credenciais).
    // Falha externa não bloqueia o cadastro — "Verificar" tenta de novo.
    if (this.cloudflare.isConfigured) {
      try {
        await this.cloudflare.createCustomHostname(dto.hostname);
        domain = await this.prisma.domain.update({
          where: { id: domain.id },
          data: { status: 'VERIFYING' },
        });
      } catch (err) {
        this.logger.error(`Cloudflare: ${(err as Error).message}`);
        domain = await this.prisma.domain.update({
          where: { id: domain.id },
          data: { status: 'ERROR' },
        });
      }
    }

    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'domain.added', target: dto.hostname },
    });

    return domain;
  }

  async verify(tenantId: string, id: string) {
    const domain = await this.prisma.domain.findUnique({ where: { id } });
    if (!domain || domain.tenantId !== tenantId) throw new NotFoundException('Domínio não encontrado');

    if (!this.cloudflare.isConfigured) {
      // Modo mock: sinaliza que a verificação está pendente de configuração real.
      return this.prisma.domain.update({ where: { id }, data: { status: 'VERIFYING' } });
    }

    // Registro pode não existir ainda (ex.: cadastrado antes da integração).
    if (domain.status === 'PENDING' || domain.status === 'ERROR') {
      try {
        await this.cloudflare.createCustomHostname(domain.hostname);
      } catch (err) {
        this.logger.warn(`Cloudflare re-registro: ${(err as Error).message}`);
      }
    }

    const status = await this.cloudflare.getStatus(domain.hostname);
    return this.prisma.domain.update({ where: { id }, data: { status } });
  }

  async remove(tenantId: string, id: string, actorId: string) {
    const domain = await this.prisma.domain.findUnique({ where: { id } });
    if (!domain || domain.tenantId !== tenantId) throw new NotFoundException('Domínio não encontrado');
    if (domain.isPrimary) throw new ForbiddenException('Não é possível remover o domínio principal');

    await this.cloudflare.deleteCustomHostname(domain.hostname);

    await this.prisma.domain.delete({ where: { id } });
    await this.prisma.auditLog.create({
      data: { tenantId, actorId, action: 'domain.removed', target: domain.hostname },
    });
  }
}
