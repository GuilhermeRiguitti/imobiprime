import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { DomainsService } from './domains.service';

const PLATFORM = 'imobimaster.com.br';

function makeDomain(over: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'd1',
    tenantId: 't1',
    hostname: 'centralimoveis.com.br',
    isPrimary: false,
    status: 'ACTIVE',
    createdAt: new Date(),
    ...over,
  };
}

function makePrisma() {
  const prisma = {
    domain: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
    },
    auditLog: { create: jest.fn() },
    $transaction: jest.fn((ops: Promise<unknown>[]) => Promise.all(ops)),
  };
  return prisma;
}

function makeCloudflare(configured = false) {
  return {
    isConfigured: configured,
    createCustomHostname: jest.fn(),
    getStatus: jest.fn(),
    deleteCustomHostname: jest.fn(),
  };
}

const config = {
  get: (_key: string, def?: unknown) => (_key === 'platformDomain' ? PLATFORM : def),
};

describe('DomainsService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let cloudflare: ReturnType<typeof makeCloudflare>;
  let revalidate: { trigger: jest.Mock };
  let service: DomainsService;

  beforeEach(() => {
    prisma = makePrisma();
    cloudflare = makeCloudflare();
    revalidate = { trigger: jest.fn() };
    service = new DomainsService(
      prisma as never,
      cloudflare as never,
      revalidate as never,
      config as never,
    );
  });

  describe('add', () => {
    it('normaliza o hostname para minúsculas antes de gravar', async () => {
      prisma.domain.findUnique.mockResolvedValue(null);
      prisma.domain.create.mockImplementation(({ data }) => Promise.resolve(makeDomain(data)));

      const res = await service.add('t1', { hostname: '  CentralImoveis.COM.br ' }, 'u1');

      expect(prisma.domain.create).toHaveBeenCalledWith({
        data: { tenantId: 't1', hostname: 'centralimoveis.com.br', status: 'PENDING' },
      });
      expect(res.isPlatform).toBe(false);
    });

    it.each(['outra.imobimaster.com.br', 'imobimaster.com.br', 'ADMIN.imobimaster.com.br'])(
      'recusa hostname da plataforma (%s) — evita reservar subdomínio de outro slug',
      async (hostname) => {
        await expect(service.add('t1', { hostname }, 'u1')).rejects.toBeInstanceOf(
          UnprocessableEntityException,
        );
        expect(prisma.domain.create).not.toHaveBeenCalled();
      },
    );

    it('não confunde domínio que só termina com o mesmo texto', async () => {
      prisma.domain.findUnique.mockResolvedValue(null);
      prisma.domain.create.mockImplementation(({ data }) => Promise.resolve(makeDomain(data)));
      await expect(
        service.add('t1', { hostname: 'fakeimobimaster.com.br' }, 'u1'),
      ).resolves.toMatchObject({ hostname: 'fakeimobimaster.com.br' });
    });
  });

  describe('setPrimary', () => {
    it('troca o principal numa transação, audita e revalida o site', async () => {
      prisma.domain.findUnique.mockResolvedValue(makeDomain());
      prisma.domain.update.mockResolvedValue(makeDomain({ isPrimary: true }));

      const res = await service.setPrimary('t1', 'd1', 'u1');

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.domain.updateMany).toHaveBeenCalledWith({
        where: { tenantId: 't1', isPrimary: true },
        data: { isPrimary: false },
      });
      expect(prisma.auditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ action: 'domain.primary_changed' }),
      });
      expect(revalidate.trigger).toHaveBeenCalledWith('domain.primary_changed');
      expect(res.isPrimary).toBe(true);
    });

    it.each(['PENDING', 'VERIFYING', 'ERROR'])('recusa domínio %s', async (status) => {
      prisma.domain.findUnique.mockResolvedValue(makeDomain({ status }));
      await expect(service.setPrimary('t1', 'd1', 'u1')).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('não enxerga domínio de outro tenant', async () => {
      prisma.domain.findUnique.mockResolvedValue(makeDomain({ tenantId: 'outro' }));
      await expect(service.setPrimary('t1', 'd1', 'u1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('já principal é no-op (sem transação nem revalidação)', async () => {
      prisma.domain.findUnique.mockResolvedValue(makeDomain({ isPrimary: true }));
      await service.setPrimary('t1', 'd1', 'u1');
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(revalidate.trigger).not.toHaveBeenCalled();
    });
  });

  describe('subdomínio da plataforma', () => {
    const sub = () => makeDomain({ hostname: `demo.${PLATFORM}` });

    it('não pode ser removido mesmo sem ser o principal', async () => {
      prisma.domain.findUnique.mockResolvedValue(sub());
      await expect(service.remove('t1', 'd1', 'u1')).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.domain.delete).not.toHaveBeenCalled();
    });

    it('verificar não consulta a Cloudflare nem muda o status', async () => {
      cloudflare.isConfigured = true;
      prisma.domain.findUnique.mockResolvedValue(sub());
      const res = await service.verify('t1', 'd1');
      expect(cloudflare.getStatus).not.toHaveBeenCalled();
      expect(prisma.domain.update).not.toHaveBeenCalled();
      expect(res).toMatchObject({ status: 'ACTIVE', isPlatform: true });
    });
  });

  it('principal que sai de ACTIVE na verificação revalida o site', async () => {
    cloudflare.isConfigured = true;
    cloudflare.getStatus.mockResolvedValue('ERROR');
    prisma.domain.findUnique.mockResolvedValue(makeDomain({ isPrimary: true }));
    prisma.domain.update.mockResolvedValue(makeDomain({ isPrimary: true, status: 'ERROR' }));

    await service.verify('t1', 'd1');
    expect(revalidate.trigger).toHaveBeenCalledWith('domain.primary_status_changed');
  });
});
