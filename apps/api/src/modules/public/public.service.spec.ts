import { NotFoundException } from '@nestjs/common';
import { PublicService } from './public.service';

function makeTenant(over: Partial<Record<string, unknown>> = {}) {
  return { id: 't1', slug: 'demo', name: 'Demo', status: 'ACTIVE', domains: [], ...over };
}

function makePrisma() {
  return {
    domain: { findUnique: jest.fn() },
    tenant: { findUnique: jest.fn() },
  };
}

const config = {
  get: (key: string, def?: unknown) => (key === 'platformDomain' ? 'imobimaster.com.br' : def),
};

describe('PublicService — host canônico', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: PublicService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new PublicService(prisma as never, config as never);
  });

  it('usa o domínio principal ACTIVE quando existe', async () => {
    prisma.domain.findUnique.mockResolvedValue({
      status: 'ACTIVE',
      tenant: makeTenant({ domains: [{ hostname: 'centralimoveis.com.br' }] }),
    });
    await expect(service.getCanonicalHost('demo.imobimaster.com.br')).resolves.toEqual({
      canonicalHost: 'centralimoveis.com.br',
    });
  });

  it('cai no subdomínio da plataforma sem principal ACTIVE', async () => {
    prisma.domain.findUnique.mockResolvedValue({ status: 'ACTIVE', tenant: makeTenant() });
    await expect(service.getCanonicalHost('centralimoveis.com.br')).resolves.toEqual({
      canonicalHost: 'demo.imobimaster.com.br',
    });
  });

  it('só considera principal ACTIVE na consulta (filtro no banco)', async () => {
    prisma.domain.findUnique.mockResolvedValue({ status: 'ACTIVE', tenant: makeTenant() });
    await service.getCanonicalHost('demo.imobimaster.com.br');
    const select = prisma.domain.findUnique.mock.calls[0][0].select.tenant.select;
    expect(select.domains.where).toEqual({ isPrimary: true, status: 'ACTIVE' });
  });

  it('resolve por slug (dev) e expõe o canonical também', async () => {
    prisma.domain.findUnique.mockResolvedValue(null);
    prisma.tenant.findUnique.mockResolvedValue(makeTenant());
    await expect(service.getCanonicalHost('demo')).resolves.toEqual({
      canonicalHost: 'demo.imobimaster.com.br',
    });
  });

  it('host de tenant inativo continua 404', async () => {
    prisma.domain.findUnique.mockResolvedValue({
      status: 'ACTIVE',
      tenant: makeTenant({ status: 'CANCELED' }),
    });
    prisma.tenant.findUnique.mockResolvedValue(null);
    await expect(service.getCanonicalHost('x.com')).rejects.toBeInstanceOf(NotFoundException);
  });
});
