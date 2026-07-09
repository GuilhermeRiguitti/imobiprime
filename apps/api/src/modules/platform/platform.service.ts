import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanLimitsService } from '../billing/plan-limits.service';

/**
 * Visão da PLATAFORMA (super-admin): tenants, assinaturas e MRR estimado.
 * Única área que enxerga além de um tenant — protegida pelo PlatformAdminGuard.
 */
@Injectable()
export class PlatformService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planLimits: PlanLimitsService,
  ) {}

  async listTenants() {
    const tenants = await this.prisma.tenant.findMany({
      select: {
        id: true,
        slug: true,
        name: true,
        status: true,
        createdAt: true,
        subscription: {
          select: { status: true, priceId: true, currentPeriodEnd: true },
        },
        _count: { select: { memberships: true, properties: true, leads: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return tenants.map((t) => ({
      id: t.id,
      slug: t.slug,
      name: t.name,
      status: t.status,
      createdAt: t.createdAt,
      subscription: t.subscription,
      counts: {
        members: t._count.memberships,
        properties: t._count.properties,
        leads: t._count.leads,
      },
    }));
  }

  async metrics() {
    const [tenantsByStatus, activeSubscriptions, totalLeads, leadsLast30d] = await Promise.all([
      this.prisma.tenant.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.subscription.findMany({
        where: { status: { in: ['active', 'trialing'] } },
        select: { priceId: true },
      }),
      this.prisma.lead.count({ where: { deletedAt: null } }),
      this.prisma.lead.count({
        where: { deletedAt: null, createdAt: { gte: new Date(Date.now() - 30 * 86_400_000) } },
      }),
    ]);

    // MRR estimado: soma dos monthlyAmount configurados em PLAN_LIMITS por priceId.
    // Sem monthlyAmount para um priceId, a assinatura conta como 0 (estimativa).
    let mrr = 0;
    const byPlan = new Map<string, { count: number; amount: number }>();
    for (const sub of activeSubscriptions) {
      const limits = this.planLimits.limitsForPrice(sub.priceId);
      const amount = limits.monthlyAmount ?? 0;
      mrr += amount;
      const entry = byPlan.get(sub.priceId) ?? { count: 0, amount };
      entry.count += 1;
      byPlan.set(sub.priceId, entry);
    }

    return {
      tenants: tenantsByStatus.map((t) => ({ status: t.status, count: t._count._all })),
      activeSubscriptions: activeSubscriptions.length,
      estimatedMrr: mrr,
      plans: [...byPlan.entries()].map(([priceId, v]) => ({
        priceId,
        subscriptions: v.count,
        monthlyAmount: v.amount,
      })),
      totalLeads,
      leadsLast30d,
    };
  }
}
