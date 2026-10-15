import {
  BadRequestException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { PrivacyService } from './privacy.service';
import { ANONYMIZED_NAME } from './anonymize';

const sha = (v: string) => createHash('sha256').update(v).digest('hex');
const tenant = { id: 't1', slug: 'demo', name: 'Central Imóveis', canonicalHost: 'central.com.br' };

function makeRequest(over: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'pr1',
    tenantId: 't1',
    email: 'titular@mail.com',
    name: 'Ana',
    type: 'DELETION',
    details: null,
    status: 'OPEN',
    verifyTokenHash: null,
    verifyExpiresAt: null,
    verifiedAt: new Date(),
    dueAt: new Date(),
    ip: '1.2.3.4',
    userAgent: 'UA',
    ...over,
  };
}

function makePrisma() {
  return {
    privacyRequest: {
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'pr1' }),
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    lead: {
      findFirst: jest.fn(),
      update: jest.fn().mockResolvedValue({ id: 'l1' }),
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 2 }),
    },
    consentRecord: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    membership: {
      findMany: jest.fn().mockResolvedValue([{ user: { email: 'admin@central.com.br' } }]),
    },
    auditLog: { create: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
}

function makeEmail() {
  return {
    sendPrivacyVerificationEmail: jest.fn().mockResolvedValue(undefined),
    sendPrivacyRequestNotice: jest.fn().mockResolvedValue(undefined),
  };
}

const config = {
  get: (key: string, def?: unknown) =>
    ({ nodeEnv: 'production', 'app.url': 'https://admin.imobimaster.com.br' })[key] ?? def,
};

describe('PrivacyService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let email: ReturnType<typeof makeEmail>;
  let publicService: { resolveTenant: jest.Mock };
  let service: PrivacyService;

  beforeEach(() => {
    prisma = makePrisma();
    email = makeEmail();
    publicService = { resolveTenant: jest.fn().mockResolvedValue(tenant) };
    service = new PrivacyService(
      prisma as never,
      email as never,
      publicService as never,
      config as never,
    );
  });

  describe('create (público)', () => {
    const dto = { host: 'central.com.br', email: ' Titular@Mail.com ', type: 'DELETION' as const };

    it('grava só o hash do token e manda o link ao e-mail do titular (no host canônico)', async () => {
      await expect(service.create(dto, '1.2.3.4', 'UA')).resolves.toEqual({ ok: true });

      const data = prisma.privacyRequest.create.mock.calls[0][0].data;
      expect(data.email).toBe('titular@mail.com');
      expect(data.status).toBeUndefined(); // default do banco: PENDING_VERIFICATION

      const [to, , , url] = email.sendPrivacyVerificationEmail.mock.calls[0];
      expect(to).toBe('titular@mail.com');
      expect(url).toMatch(
        /^https:\/\/central\.com\.br\/privacidade\/confirmar\?token=[0-9a-f]{64}$/,
      );
      const token = new URL(url).searchParams.get('token')!;
      expect(data.verifyTokenHash).toBe(sha(token));
      expect(data.verifyTokenHash).not.toBe(token);
    });

    it('honeypot preenchido: responde igual e não grava nem envia', async () => {
      await expect(service.create({ ...dto, website: 'x' })).resolves.toEqual({ ok: true });
      expect(prisma.privacyRequest.create).not.toHaveBeenCalled();
      expect(email.sendPrivacyVerificationEmail).not.toHaveBeenCalled();
    });

    it('teto de pedidos não confirmados por e-mail: resposta genérica, sem novo e-mail', async () => {
      prisma.privacyRequest.count.mockResolvedValue(3);
      await expect(service.create(dto)).resolves.toEqual({ ok: true });
      expect(email.sendPrivacyVerificationEmail).not.toHaveBeenCalled();
    });
  });

  describe('verify', () => {
    it('abre o pedido com prazo de 15 dias, queima o token e avisa o ADMIN', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(
        makeRequest({
          status: 'PENDING_VERIFICATION',
          verifyExpiresAt: new Date(Date.now() + 60_000),
          tenant: { name: tenant.name },
        }),
      );

      await expect(service.verify('a'.repeat(64))).resolves.toEqual({
        ok: true,
        tenantName: tenant.name,
      });

      expect(prisma.privacyRequest.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { verifyTokenHash: sha('a'.repeat(64)) } }),
      );
      const data = prisma.privacyRequest.update.mock.calls[0][0].data;
      expect(data.status).toBe('OPEN');
      expect(data.verifyTokenHash).toBeNull();
      expect(data.dueAt.getTime() - data.verifiedAt.getTime()).toBe(15 * 24 * 60 * 60 * 1000);
      expect(email.sendPrivacyRequestNotice).toHaveBeenCalledWith(
        'admin@central.com.br',
        tenant.name,
        'eliminação de dados',
        data.dueAt,
        'https://admin.imobimaster.com.br/dashboard/privacy',
      );
    });

    it.each([
      ['inexistente', null],
      ['expirado', makeRequest({ status: 'PENDING_VERIFICATION', verifyExpiresAt: new Date(0) })],
      ['já usado', makeRequest({ status: 'OPEN' })],
    ])('token %s → 400', async (_label, found) => {
      prisma.privacyRequest.findUnique.mockResolvedValue(found);
      await expect(service.verify('b'.repeat(64))).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.privacyRequest.update).not.toHaveBeenCalled();
    });
  });

  describe('painel (controlador)', () => {
    it('lista esconde pedidos não confirmados por padrão', async () => {
      await service.findAll('t1', {});
      expect(prisma.privacyRequest.findMany.mock.calls[0][0].where).toEqual({
        tenantId: 't1',
        status: { not: 'PENDING_VERIFICATION' },
      });
    });

    it.each([
      ['de outro tenant', makeRequest({ tenantId: 'outro' })],
      ['ainda não confirmado', makeRequest({ status: 'PENDING_VERIFICATION' })],
    ])('pedido %s → 404', async (_l, found) => {
      prisma.privacyRequest.findUnique.mockResolvedValue(found);
      await expect(service.findOne('t1', 'pr1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('detalhe não vaza hash do token, IP nem user-agent do solicitante', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(makeRequest({ verifyTokenHash: 'h' }));
      const { request } = await service.findOne('t1', 'pr1');
      expect(request).not.toHaveProperty('verifyTokenHash');
      expect(request).not.toHaveProperty('ip');
      expect(request).not.toHaveProperty('userAgent');
    });

    it('anonimiza leads e pseudonimiza consentimentos do titular, no tenant, e encerra', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(makeRequest());

      await expect(service.anonymize('t1', 'pr1', 'u1')).resolves.toEqual({
        anonymizedLeads: 2,
        pseudonymizedConsents: 1,
      });

      const leadCall = prisma.lead.updateMany.mock.calls[0][0];
      expect(leadCall.where).toEqual({
        tenantId: 't1',
        email: { equals: 'titular@mail.com', mode: 'insensitive' },
      });
      expect(leadCall.data).toMatchObject({ name: ANONYMIZED_NAME, email: null, phone: null });
      // Mantém o lead no funil (sem deletedAt): métricas não mudam para trás.
      expect(leadCall.data).not.toHaveProperty('deletedAt');

      const consentCall = prisma.consentRecord.updateMany.mock.calls[0][0];
      expect(consentCall.data.subject).toBe(`anon:${sha('titular@mail.com')}`);
      expect(prisma.privacyRequest.update.mock.calls[0][0].data.status).toBe('COMPLETED');
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'privacy.data_anonymized', target: 'pr1' }),
      });
    });

    it('não executa pedido já encerrado', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(makeRequest({ status: 'COMPLETED' }));
      await expect(service.anonymize('t1', 'pr1', 'u1')).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(prisma.lead.updateMany).not.toHaveBeenCalled();
    });

    it('recusa exige motivo', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(makeRequest());
      await expect(
        service.resolve('t1', 'pr1', { status: 'REJECTED', note: '  ' }, 'u1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        service.resolve(
          't1',
          'pr1',
          { status: 'REJECTED', note: 'Titular não identificado' },
          'u1',
        ),
      ).resolves.toBeDefined();
    });
    it('correção só alcança lead do próprio titular (vínculo pelo e-mail)', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(makeRequest({ type: 'CORRECTION' }));
      prisma.lead.findFirst.mockResolvedValue(null);
      await expect(
        service.correctLead('t1', 'pr1', 'lead-alheio', { name: 'X' }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.lead.findFirst.mock.calls[0][0].where).toEqual({
        id: 'lead-alheio',
        tenantId: 't1',
        email: { equals: 'titular@mail.com', mode: 'insensitive' },
      });
      expect(prisma.lead.update).not.toHaveBeenCalled();
    });

    it('correção audita só os nomes dos campos, nunca o valor', async () => {
      prisma.privacyRequest.findUnique.mockResolvedValue(makeRequest({ type: 'CORRECTION' }));
      prisma.lead.findFirst.mockResolvedValue({ id: 'l1' });
      await service.correctLead('t1', 'pr1', 'l1', { phone: '(32) 99999-0000' }, 'u1');
      const meta = prisma.auditLog.create.mock.calls[0][0].data.metadata;
      expect(meta).toEqual({ leadId: 'l1', fields: ['phone'] });
      expect(JSON.stringify(meta)).not.toContain('99999');
    });
  });
});
