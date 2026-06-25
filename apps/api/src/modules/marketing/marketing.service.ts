import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { UpdateMarketingConfigInput, UpsertPageSeoInput } from '../../contracts';

@Injectable()
export class MarketingService {
  constructor(private readonly prisma: PrismaService) {}

  async getConfig(tenantId: string) {
    return this.prisma.marketingConfig.upsert({
      where: { tenantId },
      create: { tenantId },
      update: {},
      include: { pages: { orderBy: { path: 'asc' } } },
    });
  }

  async updateConfig(tenantId: string, dto: UpdateMarketingConfigInput) {
    return this.prisma.marketingConfig.upsert({
      where: { tenantId },
      create: { tenantId, ...dto },
      update: dto,
      include: { pages: { orderBy: { path: 'asc' } } },
    });
  }

  async upsertPageSeo(tenantId: string, dto: UpsertPageSeoInput) {
    const config = await this.prisma.marketingConfig.upsert({
      where: { tenantId },
      create: { tenantId },
      update: {},
    });

    return this.prisma.pageSeo.upsert({
      where: { configId_path: { configId: config.id, path: dto.path } },
      create: { configId: config.id, ...dto },
      update: dto,
    });
  }

  async deletePageSeo(tenantId: string, path: string) {
    const config = await this.prisma.marketingConfig.findUnique({ where: { tenantId } });
    if (!config) return;

    await this.prisma.pageSeo.deleteMany({
      where: { configId: config.id, path },
    });
  }

  async getSitemap(tenantId: string) {
    const properties = await this.prisma.property.findMany({
      where: { tenantId, status: 'ACTIVE', deletedAt: null },
      select: { id: true, updatedAt: true },
    });

    return { properties };
  }
}
