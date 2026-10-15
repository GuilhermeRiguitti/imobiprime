import { RetentionService } from './retention.service';
import { ANONYMIZED_NAME, pseudonymize } from '../privacy/anonymize';

const now = new Date('2026-09-29T06:00:00Z');

function makePrisma() {
  return {
    tenant: { findMany: jest.fn().mockResolvedValue([{ id: 't1', leadRetentionMonths: null }]) },
    lead: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      count: jest.fn().mockResolvedValue(0),
      deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    consentRecord: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    privacyRequest: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
  };
}

const config = (over: Record<string, unknown> = {}) => ({
  get: (key: string, def?: unknown) =>
    ({ 'retention.leadMonths': 24, 'retention.purgeDeletedAfterDays': 30, ...over })[key] ?? def,
});

describe('RetentionService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: RetentionService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new RetentionService(prisma as never, config() as never);
  });

  it('usa o padrão da plataforma (24 meses de calendário) quando o tenant não define', async () => {
    await service.run(now);
    const where = prisma.lead.updateMany.mock.calls[0][0].where;
    expect(where.updatedAt.lt).toEqual(new Date('2024-09-29T06:00:00Z'));
    expect(where).toMatchObject({
      tenantId: 't1',
      deletedAt: null,
      name: { not: ANONYMIZED_NAME },
    });
  });

  it('respeita a retenção do tenant', async () => {
    prisma.tenant.findMany.mockResolvedValue([{ id: 't1', leadRetentionMonths: 6 }]);
    await service.run(now);
    expect(prisma.lead.updateMany.mock.calls[0][0].where.updatedAt.lt).toEqual(
      new Date('2026-03-29T06:00:00Z'),
    );
  });

  it('anonimiza com a mesma regra do pedido do titular (lead fica no funil)', async () => {
    await service.run(now);
    const data = prisma.lead.updateMany.mock.calls[0][0].data;
    expect(data).toMatchObject({ name: ANONYMIZED_NAME, email: null, phone: null, message: null });
    expect(data).not.toHaveProperty('deletedAt');
  });

  it('pseudonimiza o consentimento só de quem não tem mais lead identificável', async () => {
    prisma.lead.findMany.mockResolvedValue([{ email: 'sumiu@x.com' }, { email: 'voltou@x.com' }]);
    prisma.lead.count.mockImplementation(({ where }) =>
      Promise.resolve(where.email.equals === 'voltou@x.com' ? 1 : 0),
    );
    prisma.consentRecord.updateMany.mockResolvedValue({ count: 2 });

    const report = await service.run(now);

    expect(prisma.consentRecord.updateMany).toHaveBeenCalledTimes(1);
    const call = prisma.consentRecord.updateMany.mock.calls[0][0];
    expect(call.where.subject.equals).toBe('sumiu@x.com');
    expect(call.data).toEqual({ subject: pseudonymize('sumiu@x.com'), ip: null, userAgent: null });
    expect(report.pseudonymizedConsents).toBe(2);
  });

  it('expurga lead removido há mais de 30 dias e pedido LGPD não confirmado há mais de 7', async () => {
    await service.run(now);
    expect(prisma.lead.deleteMany.mock.calls[0][0].where).toEqual({
      tenantId: 't1',
      deletedAt: { lt: new Date('2026-08-30T06:00:00Z') },
    });
    expect(prisma.privacyRequest.deleteMany.mock.calls[0][0].where).toEqual({
      tenantId: 't1',
      status: 'PENDING_VERIFICATION',
      createdAt: { lt: new Date('2026-09-22T06:00:00Z') },
    });
  });

  it('audita por tenant só quando algo mudou', async () => {
    await service.run(now);
    expect(prisma.auditLog.create).not.toHaveBeenCalled();

    prisma.lead.updateMany.mockResolvedValue({ count: 3 });
    await service.run(now);
    expect(prisma.auditLog.create).toHaveBeenCalledWith({
      data: {
        tenantId: 't1',
        action: 'retention.applied',
        metadata: expect.objectContaining({ retentionMonths: 24, anonymizedLeads: 3 }),
      },
    });
  });

  it('rotina agendada desligada por env não toca no banco', async () => {
    const off = new RetentionService(
      prisma as never,
      config({ 'retention.enabled': false }) as never,
    );
    await off.scheduled();
    expect(prisma.tenant.findMany).not.toHaveBeenCalled();
  });

  it('falha na rotina agendada é logada, não derruba o processo', async () => {
    prisma.tenant.findMany.mockRejectedValue(new Error('db down'));
    await expect(service.scheduled()).resolves.toBeUndefined();
  });
});
