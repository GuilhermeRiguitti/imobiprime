import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateTenantInput } from '../../contracts';
import { toJson } from '../../common/json';

@Injectable()
export class TenantsService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(tenantId: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      include: {
        subscription: true,
        branding: true,
        domains: { where: { status: 'ACTIVE' } },
        _count: { select: { properties: true, leads: true, memberships: true } },
      },
    });
    if (!tenant) throw new NotFoundException('Tenant não encontrado');
    return tenant;
  }

  async update(tenantId: string, dto: UpdateTenantInput, actorId: string) {
    const tenant = await this.prisma.tenant.update({
      where: { id: tenantId },
      data: dto,
      select: { id: true, slug: true, name: true, status: true, updatedAt: true },
    });

    await this.prisma.auditLog.create({
      data: {
        tenantId,
        actorId,
        action: 'tenant.updated',
        metadata: toJson(dto),
      },
    });

    return tenant;
  }

  async getPublicConfig(hostname: string) {
    const domain = await this.prisma.domain.findUnique({
      where: { hostname, status: 'ACTIVE' },
      include: {
        tenant: {
          include: {
            branding: true,
            marketing: true,
          },
        },
      },
    });

    if (!domain) return null;

    const { tenant } = domain;
    if (tenant.status !== 'ACTIVE') return null;

    return {
      tenantId: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      branding: tenant.branding,
      marketing: tenant.marketing
        ? {
            ga4Id: tenant.marketing.ga4Id,
            gtmId: tenant.marketing.gtmId,
            metaPixelId: tenant.marketing.metaPixelId,
          }
        : null,
    };
  }
}
