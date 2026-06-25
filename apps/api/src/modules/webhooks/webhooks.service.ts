import {
  Injectable,
  BadRequestException,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Stripe from 'stripe';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { EmailService } from '../email/email.service';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  private readonly stripe: Stripe;
  private readonly webhookSecret: string;
  private readonly onboardingBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {
    this.stripe = new Stripe(config.get<string>('stripe.secretKey', ''), {
      apiVersion: '2025-02-24.acacia',
    });
    this.webhookSecret = config.get<string>('stripe.webhookSecret', '');
    this.onboardingBaseUrl = config.get<string>('app.onboardingUrl', 'http://localhost:3001/onboarding');
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string): Promise<void> {
    if (!this.webhookSecret) {
      throw new InternalServerErrorException('STRIPE_WEBHOOK_SECRET não configurado');
    }

    let event: Stripe.Event;
    try {
      event = this.stripe.webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    } catch (err) {
      this.logger.warn(`Assinatura inválida do webhook Stripe: ${(err as Error).message}`);
      throw new BadRequestException('Assinatura do webhook inválida');
    }

    // ─── Idempotência ────────────────────────────────────────────────────────
    const alreadyProcessed = await this.prisma.webhookEvent.findUnique({
      where: { id: event.id },
    });
    if (alreadyProcessed) {
      this.logger.log(`Evento ${event.id} já processado — ignorando`);
      return;
    }

    this.logger.log(`Processando evento Stripe: ${event.type} (${event.id})`);

    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleCheckoutSessionCompleted(
            event.data.object as Stripe.Checkout.Session,
          );
          break;

        case 'customer.subscription.created':
          await this.handleSubscriptionCreated(
            event.data.object as Stripe.Subscription,
          );
          break;

        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(
            event.data.object as Stripe.Subscription,
          );
          break;

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(
            event.data.object as Stripe.Subscription,
          );
          break;

        case 'invoice.paid':
          await this.handleInvoicePaid(event.data.object as Stripe.Invoice);
          break;

        case 'invoice.payment_failed':
          await this.handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
          break;

        default:
          this.logger.debug(`Evento não tratado: ${event.type}`);
      }

      // Registrar evento processado (idempotência)
      await this.prisma.webhookEvent.create({
        data: { id: event.id, type: event.type },
      });
    } catch (err) {
      this.logger.error(
        `Erro ao processar evento ${event.type} (${event.id})`,
        (err as Error).stack,
      );
      throw err;
    }
  }

  // ─── Handlers ─────────────────────────────────────────────────────────────

  private async handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
    const customerId = session.customer as string;
    const subscriptionId = session.subscription as string;
    const customerEmail = session.customer_details?.email ?? session.customer_email;

    if (!customerEmail) {
      this.logger.warn(`checkout.session.completed sem e-mail do cliente: ${session.id}`);
      return;
    }

    if (!subscriptionId) {
      this.logger.warn(`checkout.session.completed sem subscription: ${session.id}`);
      return;
    }

    // Buscar dados da subscription para obter o priceId
    const stripeSubscription = await this.stripe.subscriptions.retrieve(subscriptionId);
    const priceId = stripeSubscription.items.data[0]?.price.id ?? '';

    // Criar ou atualizar o tenant (idempotente por stripeCustomerId)
    let tenant = await this.prisma.tenant.findFirst({
      where: { subscription: { stripeCustomerId: customerId } },
    });

    if (!tenant) {
      const slug = `tenant-${crypto.randomBytes(4).toString('hex')}`;
      tenant = await this.prisma.tenant.create({
        data: {
          slug,
          name: customerEmail,
          status: 'PENDING',
          subscription: {
            create: {
              stripeCustomerId: customerId,
              stripeSubscriptionId: subscriptionId,
              priceId,
              status: stripeSubscription.status,
              currentPeriodStart: new Date(stripeSubscription.current_period_start * 1000),
              currentPeriodEnd: new Date(stripeSubscription.current_period_end * 1000),
            },
          },
        },
      });
      this.logger.log(`Tenant criado: ${tenant.id} para ${customerEmail}`);
    }

    // Gerar token de onboarding (uso único, 72h)
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + 72);

    await this.prisma.onboardingToken.create({
      data: { token, tenantId: tenant.id, email: customerEmail, expiresAt },
    });

    const onboardingUrl = `${this.onboardingBaseUrl}?token=${token}`;

    await this.email.sendOnboardingEmail(customerEmail, onboardingUrl);

    this.logger.log(`Token de onboarding gerado para tenant ${tenant.id} (${customerEmail})`);
  }

  private async handleSubscriptionCreated(subscription: Stripe.Subscription) {
    const customerId = subscription.customer as string;
    const priceId = subscription.items.data[0]?.price.id ?? '';

    const existing = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscription.id },
    });
    if (existing) return;

    const tenant = await this.prisma.tenant.findFirst({
      where: { subscription: { stripeCustomerId: customerId } },
    });
    if (!tenant) {
      this.logger.warn(`customer.subscription.created: tenant não encontrado para ${customerId}`);
      return;
    }

    await this.prisma.subscription.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        priceId,
        status: subscription.status,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
      update: {
        status: subscription.status,
        priceId,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });
  }

  private async handleSubscriptionUpdated(subscription: Stripe.Subscription) {
    const priceId = subscription.items.data[0]?.price.id ?? '';

    const existing = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscription.id },
    });
    if (!existing) {
      await this.handleSubscriptionCreated(subscription);
      return;
    }

    await this.prisma.subscription.update({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status,
        priceId,
        currentPeriodStart: new Date(subscription.current_period_start * 1000),
        currentPeriodEnd: new Date(subscription.current_period_end * 1000),
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });

    // Sincronizar status do tenant
    const tenantStatus = this.mapStripeStatusToTenantStatus(subscription.status);
    if (tenantStatus) {
      await this.prisma.tenant.update({
        where: { id: existing.tenantId },
        data: { status: tenantStatus },
      });
    }

    this.logger.log(`Subscription atualizada: ${subscription.id} → ${subscription.status}`);
  }

  private async handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    const existing = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: subscription.id },
    });
    if (!existing) return;

    await this.prisma.subscription.update({
      where: { stripeSubscriptionId: subscription.id },
      data: { status: 'canceled' },
    });

    await this.prisma.tenant.update({
      where: { id: existing.tenantId },
      data: { status: 'CANCELED' },
    });

    this.logger.log(`Subscription cancelada: ${subscription.id} → tenant ${existing.tenantId} CANCELED`);
  }

  private async handleInvoicePaid(invoice: Stripe.Invoice) {
    if (!invoice.subscription) return;

    await this.prisma.subscription.updateMany({
      where: { stripeSubscriptionId: invoice.subscription as string },
      data: {
        status: 'active',
        currentPeriodEnd: invoice.period_end
          ? new Date(invoice.period_end * 1000)
          : undefined,
      },
    });

    const sub = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: invoice.subscription as string },
    });
    if (sub) {
      await this.prisma.tenant.update({
        where: { id: sub.tenantId },
        data: { status: 'ACTIVE' },
      });
    }
  }

  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice) {
    if (!invoice.subscription) return;

    const sub = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: invoice.subscription as string },
    });
    if (!sub) return;

    await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { status: 'past_due' },
    });

    await this.prisma.tenant.update({
      where: { id: sub.tenantId },
      data: { status: 'PAST_DUE' },
    });

    this.logger.warn(`Pagamento falhou para subscription ${invoice.subscription} — tenant ${sub.tenantId} PAST_DUE`);
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  private mapStripeStatusToTenantStatus(
    stripeStatus: string,
  ): 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | null {
    switch (stripeStatus) {
      case 'active':
      case 'trialing':
        return 'ACTIVE';
      case 'past_due':
      case 'unpaid':
        return 'PAST_DUE';
      case 'canceled':
        return 'CANCELED';
      default:
        return null;
    }
  }
}
