import { ForbiddenException, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TenantGuard } from './tenant.guard';
import { BILLING_EXEMPT_KEY } from '../decorators/billing-exempt.decorator';

const DAY = 24 * 60 * 60 * 1000;

function makePrisma(tenant: { status: string; pastDueSince: Date | null } | null) {
  return {
    domain: { findUnique: jest.fn().mockResolvedValue(null) },
    membership: {
      findUnique: jest.fn().mockResolvedValue(tenant ? { role: 'ADMIN', tenant } : null),
    },
  };
}

const config = { get: (key: string, def?: unknown) => (key === 'billing.graceDays' ? 7 : def) };

function makeContext(request: Record<string, unknown>, exempt = false) {
  const handler = () => undefined;
  class Ctrl {}
  if (exempt) Reflect.defineMetadata(BILLING_EXEMPT_KEY, true, handler);
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => Ctrl,
  } as never;
}

function request() {
  return {
    user: { userId: 'u1', email: 'a@b.c' },
    headers: { 'x-tenant-id': 't1' },
  } as Record<string, unknown>;
}

describe('TenantGuard — acesso por billing', () => {
  const guardFor = (tenant: Parameters<typeof makePrisma>[0]) =>
    new TenantGuard(makePrisma(tenant) as never, new Reflector(), config as never);

  it('PAST_DUE na carência passa e anexa o estado ao request', async () => {
    const req = request();
    const guard = guardFor({ status: 'PAST_DUE', pastDueSince: new Date(Date.now() - DAY) });
    await expect(guard.canActivate(makeContext(req))).resolves.toBe(true);
    expect(req.billing).toMatchObject({ access: 'grace' });
  });

  it('carência vencida responde 402 BILLING_LOCKED', async () => {
    const guard = guardFor({ status: 'PAST_DUE', pastDueSince: new Date(Date.now() - 30 * DAY) });
    const err = await guard.canActivate(makeContext(request())).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(HttpStatus.PAYMENT_REQUIRED);
    expect((err as HttpException).getResponse()).toMatchObject({ code: 'BILLING_LOCKED' });
  });

  it('carência vencida passa em rota @BillingExempt (para conseguir pagar)', async () => {
    const guard = guardFor({ status: 'PAST_DUE', pastDueSince: new Date(Date.now() - 30 * DAY) });
    await expect(guard.canActivate(makeContext(request(), true))).resolves.toBe(true);
  });

  it.each(['CANCELED', 'SUSPENDED'])('%s continua 403 mesmo em rota exempt', async (status) => {
    const guard = guardFor({ status, pastDueSince: null });
    await expect(guard.canActivate(makeContext(request(), true))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('sem membership continua 403', async () => {
    await expect(guardFor(null).canActivate(makeContext(request()))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
