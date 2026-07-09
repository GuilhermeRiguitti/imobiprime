import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Agregações para o dashboard do tenant: funil de leads, origem (source/UTM),
 * imóveis mais procurados. Tudo escopado por tenantId.
 */
@Injectable()
export class MetricsService {
  constructor(private readonly prisma: PrismaService) {}

  async overview(tenantId: string) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [
      activeProperties,
      totalLeads,
      leadsLast30d,
      leadsByStatus,
      leadsBySource,
      topByLeads,
      recentLeads,
    ] = await Promise.all([
      this.prisma.property.count({
        where: { tenantId, status: 'ACTIVE', deletedAt: null },
      }),
      this.prisma.lead.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.lead.count({
        where: { tenantId, deletedAt: null, createdAt: { gte: thirtyDaysAgo } },
      }),
      this.prisma.lead.groupBy({
        by: ['status'],
        where: { tenantId, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.lead.groupBy({
        by: ['source'],
        where: { tenantId, deletedAt: null },
        _count: { _all: true },
        orderBy: { _count: { source: 'desc' } },
        take: 8,
      }),
      this.prisma.lead.groupBy({
        by: ['propertyId'],
        where: { tenantId, deletedAt: null, propertyId: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { propertyId: 'desc' } },
        take: 5,
      }),
      this.prisma.lead.findMany({
        where: { tenantId, deletedAt: null },
        select: { id: true, name: true, status: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
        take: 5,
      }),
    ]);

    // Resolve os títulos dos imóveis mais procurados em uma query só.
    const topIds = topByLeads.map((t) => t.propertyId).filter((id): id is string => !!id);
    const titles = topIds.length
      ? await this.prisma.property.findMany({
          where: { id: { in: topIds } },
          select: { id: true, title: true },
        })
      : [];
    const titleById = new Map(titles.map((t) => [t.id, t.title]));

    return {
      activeProperties,
      totalLeads,
      leadsLast30d,
      funnel: leadsByStatus.map((s) => ({ status: s.status, count: s._count._all })),
      sources: leadsBySource.map((s) => ({
        source: s.source ?? 'direto',
        count: s._count._all,
      })),
      topProperties: topByLeads.map((t) => ({
        propertyId: t.propertyId,
        title: titleById.get(t.propertyId ?? '') ?? '(imóvel removido)',
        leads: t._count._all,
      })),
      recentLeads,
    };
  }
}
