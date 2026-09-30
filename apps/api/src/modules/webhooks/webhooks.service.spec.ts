import { BadRequestException } from '@nestjs/common';
import Stripe from 'stripe';
import { WebhooksService } from './webhooks.service';

const WEBHOOK_SECRET = 'whsec_test_secret';

const stripeForSigning = new Stripe('sk_test_dummy', { apiVersion: '2025-02-24.acacia' });

function signedPayload(event: Record<string, unknown>): { body: Buffer; header: string } {
  const payload = JSON.stringify(event);
  const header = stripeForSigning.webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET,
  });
  return { body: Buffer.from(payload), header };
}

function makePrisma() {
  return {
    webhookEvent: {
      create: jest.fn().mockResolvedValue({}),
      delete: jest.fn().mockResolvedValue({}),
    },
    tenant: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    subscription: {
      findUnique: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      upsert: jest.fn(),
    },
    onboardingToken: {
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({}),
    },
  };
}

function makeConfig() {
  const values: Record<string, string> = {
    'stripe.secretKey': 'sk_test_dummy',
    'stripe.webhookSecret': WEBHOOK_SECRET,
    'app.onboardingUrl': 'http://localhost:3002/onboarding',
  };
  return { get: (key: string, def?: unknown) => values[key] ?? def };
}

function makeEmail() {
  return { sendOnboardingEmail: jest.fn().mockResolvedValue(undefined) };
}

describe('WebhooksService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let email: ReturnType<typeof makeEmail>;
  let service: WebhooksService;

  beforeEach(() => {
    prisma = makePrisma();
    email = makeEmail();
    service = new WebhooksService(prisma as never, email as never, makeConfig() as never);
  });

  it('rejeita assinatura inválida com 400 sem tocar no banco', async () => {
    const body = Buffer.from(JSON.stringify({ id: 'evt_1', type: 'invoice.paid' }));
    await expect(
      service.handleStripeWebhook(body, 't=1,v1=assinatura-falsa'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.webhookEvent.create).not.toHaveBeenCalled();
  });

  it('idempotência claim-first: evento duplicado (P2002) é ignorado sem processar', async () => {
    prisma.webhookEvent.create.mockRejectedValue({ code: 'P2002' });
    const { body, header } = signedPayload({
      id: 'evt_dup',
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_1' } },
    });

    await expect(service.handleStripeWebhook(body, header)).resolves.toBeUndefined();
    // handler não rodou: nenhuma consulta de subscription foi feita
    expect(prisma.subscription.findUnique).not.toHaveBeenCalled();
  });

  it('falha no handler libera o claim (delete) para o retry do Stripe', async () => {
    prisma.subscription.findUnique.mockRejectedValue(new Error('db down'));
    const { body, header } = signedPayload({
      id: 'evt_fail',
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_1' } },
    });

    await expect(service.handleStripeWebhook(body, header)).rejects.toThrow('db down');
    expect(prisma.webhookEvent.delete).toHaveBeenCalledWith({ where: { id: 'evt_fail' } });
  });

  it('checkout.session.completed REUSA token de onboarding válido (retry não duplica e-mail de link novo)', async () => {
    // Mocka só o retrieve — a verificação de assinatura continua real.
    const stripe = (service as unknown as { stripe: Stripe }).stripe;
    jest.spyOn(stripe.subscriptions, 'retrieve').mockResolvedValue({
      id: 'sub_1',
      status: 'active',
      items: { data: [{ price: { id: 'price_1' } }] },
      current_period_start: 1_700_000_000,
      current_period_end: 1_702_600_000,
    } as never);

    prisma.tenant.findFirst.mockResolvedValue({ id: 'ten_1' });
    prisma.onboardingToken.findFirst.mockResolvedValue({ token: 'tok-existente' });

    const { body, header } = signedPayload({
      id: 'evt_checkout',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_1',
          customer: 'cus_1',
          subscription: 'sub_1',
          customer_details: { email: 'dona@imobiliaria.com' },
        },
      },
    });

    await service.handleStripeWebhook(body, header);

    expect(prisma.onboardingToken.create).not.toHaveBeenCalled();
    expect(email.sendOnboardingEmail).toHaveBeenCalledWith(
      'dona@imobiliaria.com',
      expect.stringContaining('tok-existente'),
    );
  });
  describe('carência de billing (pastDueSince)', () => {
    const invoiceEvent = (id: string, type: string) =>
      signedPayload({ id, type, data: { object: { id: 'in_1', subscription: 'sub_1' } } });

    beforeEach(() => {
      prisma.subscription.findUnique.mockResolvedValue({ id: 's1', tenantId: 'ten_1' });
    });

    it('payment_failed marca o início só se ainda não houver (retentativa não reinicia a carência)', async () => {
      const { body, header } = invoiceEvent('evt_fail_1', 'invoice.payment_failed');
      await service.handleStripeWebhook(body, header);

      expect(prisma.tenant.updateMany).toHaveBeenCalledWith({
        where: { id: 'ten_1', pastDueSince: null },
        data: { pastDueSince: expect.any(Date) },
      });
      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: 'ten_1' },
        data: { status: 'PAST_DUE' },
      });
      // A data vem antes do status: ninguém lê PAST_DUE sem início.
      expect(prisma.tenant.updateMany.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.tenant.update.mock.invocationCallOrder[0],
      );
    });

    it('invoice.paid volta para ACTIVE e limpa o início da inadimplência', async () => {
      const { body, header } = invoiceEvent('evt_paid_1', 'invoice.paid');
      await service.handleStripeWebhook(body, header);

      expect(prisma.tenant.update).toHaveBeenCalledWith({
        where: { id: 'ten_1' },
        data: { status: 'ACTIVE', pastDueSince: null },
      });
    });
  });
});
