import { NotFoundException } from '@nestjs/common';
import { LeadsService } from './leads.service';

/** Mocks mínimos — o service é instanciado direto, sem TestingModule. */
function makePrisma() {
  return {
    tenant: { findUnique: jest.fn() },
    property: { findUnique: jest.fn() },
    lead: { create: jest.fn() },
    consentRecord: { create: jest.fn() },
    membership: { findMany: jest.fn().mockResolvedValue([]) },
  };
}

function makeEmail() {
  return { sendLeadNotification: jest.fn().mockResolvedValue(undefined) };
}

const baseDto = { name: 'Fulano', consent: false };

describe('LeadsService.create (rota pública)', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let email: ReturnType<typeof makeEmail>;
  let service: LeadsService;

  beforeEach(() => {
    prisma = makePrisma();
    email = makeEmail();
    service = new LeadsService(
      prisma as never,
      email as never,
      {
        get: (_k: string, def?: unknown) => def,
      } as never,
    );
  });

  it('rejeita tenant inexistente com 404 (não 500 de FK)', async () => {
    prisma.tenant.findUnique.mockResolvedValue(null);
    await expect(service.create('nao-existe', baseDto)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.lead.create).not.toHaveBeenCalled();
  });

  it('rejeita tenant CANCELED', async () => {
    prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'CANCELED' });
    await expect(service.create('t1', baseDto)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejeita chamada sem tenantId', async () => {
    await expect(service.create(undefined, baseDto)).rejects.toThrow();
  });

  it('honeypot preenchido: responde ok sem persistir nem notificar', async () => {
    prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'ACTIVE' });
    const result = await service.create('t1', { ...baseDto, website: 'http://spam' });
    expect(result).toMatchObject({ id: 'ok' });
    expect(prisma.lead.create).not.toHaveBeenCalled();
    expect(email.sendLeadNotification).not.toHaveBeenCalled();
  });

  it('descarta propertyId de OUTRO tenant (anti-IDOR), mantendo o lead', async () => {
    prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'ACTIVE' });
    prisma.property.findUnique.mockResolvedValue({ tenantId: 'OUTRO', deletedAt: null });
    prisma.lead.create.mockResolvedValue({ id: 'l1', property: null });

    await service.create('t1', { ...baseDto, propertyId: 'p-alheio' });

    const data = prisma.lead.create.mock.calls[0][0].data;
    expect(data.propertyId).toBeUndefined();
    expect(data.tenantId).toBe('t1');
  });

  it('falha no e-mail NÃO falha a captação', async () => {
    prisma.tenant.findUnique.mockResolvedValue({ id: 't1', status: 'ACTIVE' });
    prisma.lead.create.mockResolvedValue({ id: 'l1', property: null });
    prisma.membership.findMany.mockRejectedValue(new Error('smtp down'));

    await expect(service.create('t1', baseDto)).resolves.toMatchObject({ id: 'l1' });
  });

  it('recusa lead de tenant com a carência de billing vencida (site fora do ar)', async () => {
    prisma.tenant.findUnique.mockResolvedValue({
      id: 't1',
      status: 'PAST_DUE',
      pastDueSince: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    });
    await expect(service.create('t1', { name: 'X', consent: true })).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
