import { Injectable, Logger, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';

export interface PlanLimits {
  maxProperties: number;
  maxUsers: number;
  /** Valor mensal em BRL — alimenta a estimativa de MRR (opcional). */
  monthlyAmount?: number;
}

export interface PlanUsage {
  properties: number;
  users: number;
}

/**
 * Mapeia priceId (Stripe) → quotas do plano (doc 05 §2), via env PLAN_LIMITS
 * (JSON). Tenants sem assinatura ou com priceId fora do mapa usam os defaults.
 * O enforcement acontece na criação de imóvel e no convite de membro.
 */
@Injectable()
export class PlanLimitsService {
  private readonly logger = new Logger(PlanLimitsService.name);
  private readonly byPriceId: Record<string, PlanLimits>;
  private readonly defaults: PlanLimits;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService,
  ) {
    this.defaults = {
      maxProperties: config.get<number>('plans.defaultMaxProperties', 100),
      maxUsers: config.get<number>('plans.defaultMaxUsers', 10),
    };

    const raw = config.get<string>('plans.limits', '');
    let parsed: Record<string, PlanLimits> = {};
    if (raw) {
      try {
        parsed = JSON.parse(raw) as Record<string, PlanLimits>;
      } catch {
        this.logger.error('PLAN_LIMITS não é um JSON válido — usando apenas os defaults.');
      }
    }
    this.byPriceId = parsed;
  }

  limitsForPrice(priceId: string | null | undefined): PlanLimits {
    return (priceId && this.byPriceId[priceId]) || this.defaults;
  }

  async getLimits(tenantId: string): Promise<PlanLimits> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
      select: { priceId: true },
    });
    return this.limitsForPrice(subscription?.priceId);
  }

  async getUsage(tenantId: string): Promise<PlanUsage> {
    const [properties, users] = await Promise.all([
      this.prisma.property.count({ where: { tenantId, deletedAt: null } }),
      this.prisma.membership.count({ where: { tenantId } }),
    ]);
    return { properties, users };
  }

  /** 403 com mensagem clara quando o plano não comporta mais um imóvel. */
  async assertCanCreateProperty(tenantId: string): Promise<void> {
    const limits = await this.getLimits(tenantId);
    const count = await this.prisma.property.count({ where: { tenantId, deletedAt: null } });
    if (count >= limits.maxProperties) {
      throw new ForbiddenException(
        `Limite do plano atingido (${limits.maxProperties} imóveis). Faça upgrade para cadastrar mais.`,
      );
    }
  }

  /** 403 com mensagem clara quando o plano não comporta mais um membro. */
  async assertCanAddMember(tenantId: string): Promise<void> {
    const limits = await this.getLimits(tenantId);
    const count = await this.prisma.membership.count({ where: { tenantId } });
    if (count >= limits.maxUsers) {
      throw new ForbiddenException(
        `Limite do plano atingido (${limits.maxUsers} usuários). Faça upgrade para convidar mais.`,
      );
    }
  }
}
