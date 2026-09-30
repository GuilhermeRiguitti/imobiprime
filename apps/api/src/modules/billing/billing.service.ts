import {
  Injectable,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import { PrismaService } from '../../prisma/prisma.service';
import { PlanLimitsService } from './plan-limits.service';

@Injectable()
export class BillingService {
  // null sem STRIPE_SECRET_KEY (ADR-017): o SDK lança no construtor sem chave,
  // e isso derrubava o boot da API inteira em dev/CI sem conta Stripe.
  private readonly stripe: Stripe | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly planLimits: PlanLimitsService,
  ) {
    const secretKey = config.get<string>('stripe.secretKey', '');
    this.stripe = secretKey ? new Stripe(secretKey, { apiVersion: '2025-02-24.acacia' }) : null;
  }

  async getSubscription(tenantId: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
    });
    if (!subscription) throw new NotFoundException('Assinatura não encontrada');

    const [limits, usage] = await Promise.all([
      this.planLimits.getLimits(tenantId),
      this.planLimits.getUsage(tenantId),
    ]);

    return { ...subscription, limits, usage };
  }

  async createCustomerPortalSession(tenantId: string, returnUrl: string) {
    const subscription = await this.prisma.subscription.findUnique({
      where: { tenantId },
    });
    if (!subscription) throw new NotFoundException('Assinatura não encontrada');

    if (!this.stripe) throw new InternalServerErrorException('Stripe não configurado');

    const session = await this.stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: returnUrl,
    });

    return { url: session.url };
  }

  getPublicConfig() {
    return {
      publishableKey: this.config.get<string>('stripe.publishableKey', ''),
      pricingTableId: this.config.get<string>('stripe.pricingTableId', ''),
    };
  }
}
