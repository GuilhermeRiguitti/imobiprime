import { ForbiddenException } from '@nestjs/common';
import { PlanLimitsService } from './plan-limits.service';

function makePrisma() {
  return {
    subscription: { findUnique: jest.fn() },
    property: { count: jest.fn() },
    membership: { count: jest.fn() },
  };
}

function makeConfig(limitsJson: string) {
  const values: Record<string, unknown> = {
    'plans.limits': limitsJson,
    'plans.defaultMaxProperties': 100,
    'plans.defaultMaxUsers': 10,
  };
  return { get: (key: string, def?: unknown) => values[key] ?? def };
}

const PLAN_LIMITS = JSON.stringify({
  price_basic: { maxProperties: 2, maxUsers: 1, monthlyAmount: 149 },
});

describe('PlanLimitsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: PlanLimitsService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new PlanLimitsService(prisma as never, makeConfig(PLAN_LIMITS) as never);
  });

  it('mapeia priceId conhecido e cai nos defaults para desconhecido/sem assinatura', () => {
    expect(service.limitsForPrice('price_basic')).toMatchObject({ maxProperties: 2 });
    expect(service.limitsForPrice('price_zzz')).toMatchObject({ maxProperties: 100 });
    expect(service.limitsForPrice(null)).toMatchObject({ maxUsers: 10 });
  });

  it('PLAN_LIMITS inválido não derruba o boot — usa defaults', () => {
    const broken = new PlanLimitsService(prisma as never, makeConfig('{oops') as never);
    expect(broken.limitsForPrice('price_basic')).toMatchObject({ maxProperties: 100 });
  });

  it('bloqueia criação de imóvel no limite do plano (403)', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ priceId: 'price_basic' });
    prisma.property.count.mockResolvedValue(2); // já no teto (max 2)
    await expect(service.assertCanCreateProperty('t1')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('permite criação abaixo do limite', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ priceId: 'price_basic' });
    prisma.property.count.mockResolvedValue(1);
    await expect(service.assertCanCreateProperty('t1')).resolves.toBeUndefined();
  });

  it('bloqueia convite de membro no limite de usuários', async () => {
    prisma.subscription.findUnique.mockResolvedValue({ priceId: 'price_basic' });
    prisma.membership.count.mockResolvedValue(1); // teto (max 1)
    await expect(service.assertCanAddMember('t1')).rejects.toBeInstanceOf(ForbiddenException);
  });
});
