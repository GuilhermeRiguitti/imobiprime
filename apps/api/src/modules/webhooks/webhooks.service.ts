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
import { PENDING_TENANT_NAME } from '../onboarding/onboarding.service';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);
  // null sem STRIPE_SECRET_KEY (ADR-017) — ver BillingService.
  private readonly stripe: Stripe | null;
  private readonly webhookSecret: string;
  private readonly onboardingBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly config: ConfigService,
  ) {
    const secretKey = config.get<string>('stripe.secretKey', '');
    this.stripe = secretKey ? new Stripe(secretKey, { apiVersion: '2025-02-24.acacia' }) : null;
    this.webhookSecret = config.get<string>('stripe.webhookSecret', '');
    this.onboardingBaseUrl = config.get<string>(
      'app.onboardingUrl',
      'http://localhost:3002/onboarding',
    );
  }

  /** handleStripeWebhook já barra a falta de chave antes de processar o evento. */
  private requireStripe(): Stripe {
    if (!this.stripe) throw new InternalServerErrorException('STRIPE_SECRET_KEY não configurado');
    return this.stripe;
  }

  async handleStripeWebhook(rawBody: Buffer, signature: string): Promise<void> {
    if (!this.webhookSecret) {
      throw new InternalServerErrorException('STRIPE_WEBHOOK_SECRET não configurado');
    }
    if (!this.stripe) {
      throw new InternalServerErrorException('STRIPE_SECRET_KEY não configurado');
    }

    let event: Stripe.Event;
    try {
      event = this.requireStripe().webhooks.constructEvent(rawBody, signature, this.webhookSecret);
    } catch (err) {
      this.logger.warn(`Assinatura inválida do webhook Stripe: ${(err as Error).message}`);
      throw new BadRequestException('Assinatura do webhook inválida');
    }

    // ─── Idempotência (claim-first) ──────────────────────────────────────────
    // Grava o evento ANTES de processar: o unique de `id` elimina a race entre
    // entregas concorrentes do mesmo evento (create duplicado → P2002 → ignora).
    try {
      await this.prisma.webhookEvent.create({
        data: { id: event.id, type: event.type },
      });
    } catch (err) {
      if ((err as { code?: string }).code === 'P2002') {
        this.logger.log(`Evento ${event.id} já processado — ignorando`);
        return;
      }
      throw err;
    }

    this.logger.log(`Processando evento Stripe: ${event.type} (${event.id})`);

    try {
      switch (event.type) {
        case 'checkout.session.completed':
          await this.handleCheckoutSessionCompleted(event.data.object as Stripe.Checkout.Session);
          break;

        case 'customer.subscription.created':
          await this.handleSubscriptionCreated(event.data.object as Stripe.Subscription);
          break;

        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
          break;

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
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
    } catch (err) {
      // Libera o claim para o retry do Stripe reprocessar o evento.
      await this.prisma.webhookEvent.delete({ where: { id: event.id } }).catch(() => undefined);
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
    const stripeSubscription = await this.requireStripe().subscriptions.retrieve(subscriptionId);
    const priceId = stripeSubscription.items.data[0]?.price.id ?? '';
    const period = this.subscriptionPeriod(stripeSubscription);

    // Criar ou atualizar o tenant (idempotente por stripeCustomerId)
    let tenant = await this.prisma.tenant.findFirst({
      where: { subscription: { stripeCustomerId: customerId } },
    });

    if (!tenant) {
      const slug = `tenant-${crypto.randomBytes(4).toString('hex')}`;
      tenant = await this.prisma.tenant.create({
        data: {
          slug,
          name: PENDING_TENANT_NAME,
          status: 'PENDING',
          subscription: {
            create: {
              stripeCustomerId: customerId,
              stripeSubscriptionId: subscriptionId,
              priceId,
              status: stripeSubscription.status,
              currentPeriodStart: period.start,
              currentPeriodEnd: period.end,
            },
          },
        },
      });
      this.logger.log(`Tenant criado: ${tenant.id} para ${customerEmail}`);
    }

    // Reusar token de onboarding válido, se existir — reprocessamento do evento
    // (retry do Stripe) não pode gerar um segundo link ativo nem duplicar e-mail.
    const existingToken = await this.prisma.onboardingToken.findFirst({
      where: {
        tenantId: tenant.id,
        email: customerEmail,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    let token = existingToken?.token;
    if (!token) {
      token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 72);

      await this.prisma.onboardingToken.create({
        data: { token, tenantId: tenant.id, email: customerEmail, expiresAt },
      });
    }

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

    const period = this.subscriptionPeriod(subscription);
    await this.prisma.subscription.upsert({
      where: { tenantId: tenant.id },
      create: {
        tenantId: tenant.id,
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscription.id,
        priceId,
        status: subscription.status,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
      update: {
        status: subscription.status,
        priceId,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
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

    const period = this.subscriptionPeriod(subscription);
    await this.prisma.subscription.update({
      where: { stripeSubscriptionId: subscription.id },
      data: {
        status: subscription.status,
        priceId,
        currentPeriodStart: period.start,
        currentPeriodEnd: period.end,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
      },
    });

    // Sincronizar status do tenant
    const tenantStatus = this.mapStripeStatusToTenantStatus(subscription.status);
    if (tenantStatus) {
      await this.setTenantBillingStatus(existing.tenantId, tenantStatus);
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

    await this.setTenantBillingStatus(existing.tenantId, 'CANCELED');

    this.logger.log(
      `Subscription cancelada: ${subscription.id} → tenant ${existing.tenantId} CANCELED`,
    );
  }

  private async handleInvoicePaid(invoice: Stripe.Invoice) {
    if (!invoice.subscription) return;

    await this.prisma.subscription.updateMany({
      where: { stripeSubscriptionId: invoice.subscription as string },
      data: {
        status: 'active',
        currentPeriodEnd: invoice.period_end ? new Date(invoice.period_end * 1000) : undefined,
      },
    });

    const sub = await this.prisma.subscription.findUnique({
      where: { stripeSubscriptionId: invoice.subscription as string },
    });
    if (sub) {
      await this.setTenantBillingStatus(sub.tenantId, 'ACTIVE');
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

    await this.setTenantBillingStatus(sub.tenantId, 'PAST_DUE');

    this.logger.warn(
      `Pagamento falhou para subscription ${invoice.subscription} — tenant ${sub.tenantId} PAST_DUE`,
    );
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────

  /**
   * Muda o status de billing do tenant mantendo `pastDueSince` coerente
   * (base da carência — ADR-024).
   *
   * O início só é gravado na ENTRADA em PAST_DUE: a Stripe reenvia
   * `invoice.payment_failed` a cada retentativa de cobrança, e cada reenvio
   * não pode reiniciar a carência. Qualquer outro status encerra a
   * inadimplência e limpa a data. A data é gravada antes do status para que
   * nenhum leitor veja PAST_DUE sem início.
   */
  private async setTenantBillingStatus(
    tenantId: string,
    status: 'ACTIVE' | 'PAST_DUE' | 'CANCELED',
  ) {
    if (status === 'PAST_DUE') {
      await this.prisma.tenant.updateMany({
        where: { id: tenantId, pastDueSince: null },
        data: { pastDueSince: new Date() },
      });
      await this.prisma.tenant.update({ where: { id: tenantId }, data: { status } });
      return;
    }
    await this.prisma.tenant.update({
      where: { id: tenantId },
      data: { status, pastDueSince: null },
    });
  }

  /**
   * Lê current_period_start/end de forma defensiva: em versões novas da API da
   * Stripe esses campos migraram da subscription para os subscription items.
   * Nunca produz Invalid Date — campo ausente vira undefined (coluna nullable).
   */
  private subscriptionPeriod(subscription: Stripe.Subscription): {
    start?: Date;
    end?: Date;
  } {
    const item = subscription.items?.data?.[0] as
      | { current_period_start?: number; current_period_end?: number }
      | undefined;
    const start = subscription.current_period_start ?? item?.current_period_start;
    const end = subscription.current_period_end ?? item?.current_period_end;
    return {
      start: typeof start === 'number' ? new Date(start * 1000) : undefined,
      end: typeof end === 'number' ? new Date(end * 1000) : undefined,
    };
  }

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
