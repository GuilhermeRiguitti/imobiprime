import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { buildValidationPipe } from '../src/common/validation';

/**
 * E2E de ISOLAMENTO ENTRE TENANTS (DoD da Fase 1 do roadmap):
 * prova que um usuário do tenant B não lê nem altera dados do tenant A,
 * nem forjando o header x-tenant-id. Requer Postgres rodando (infra:up).
 */
describe('Isolamento entre tenants (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const run = Date.now();
  const password = 'senha-e2e-12345';

  let tenantA: { id: string };
  let tenantB: { id: string };
  let cookieA: string;
  let cookieB: string;
  let propertyA: { id: string };
  let leadA: { id: string };

  const emailA = `admin-a-${run}@e2e.local`;
  const emailB = `admin-b-${run}@e2e.local`;

  async function login(email: string): Promise<string> {
    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(200);
    const cookies = res.headers['set-cookie'];
    return Array.isArray(cookies) ? cookies.join('; ') : String(cookies);
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    app.setGlobalPrefix('api/v1', { exclude: ['health', 'webhooks/stripe'] });
    // Mesmo pipe do bootstrap real: sem ele os DTOs de query não são
    // transformados, os defaults de paginação somem e o service faz skip: NaN.
    app.useGlobalPipes(buildValidationPipe());
    await app.init();

    prisma = app.get(PrismaService);

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });

    tenantA = await prisma.tenant.create({
      data: { slug: `e2e-a-${run}`, name: 'Tenant A', status: 'ACTIVE' },
    });
    tenantB = await prisma.tenant.create({
      data: { slug: `e2e-b-${run}`, name: 'Tenant B', status: 'ACTIVE' },
    });

    const userA = await prisma.user.create({ data: { email: emailA, passwordHash } });
    const userB = await prisma.user.create({ data: { email: emailB, passwordHash } });

    await prisma.membership.create({
      data: { userId: userA.id, tenantId: tenantA.id, role: 'ADMIN' },
    });
    await prisma.membership.create({
      data: { userId: userB.id, tenantId: tenantB.id, role: 'ADMIN' },
    });

    propertyA = await prisma.property.create({
      data: { tenantId: tenantA.id, title: 'Casa secreta do A', type: 'HOUSE', purpose: 'SALE' },
    });
    leadA = await prisma.lead.create({
      data: { tenantId: tenantA.id, name: 'Lead do A', consent: true },
    });

    // iron-session regrava o cookie ao salvar o activeTenantId — usar o
    // set-cookie DA RESPOSTA do select-tenant, não o do login.
    async function loginAndSelect(email: string, tenantId: string): Promise<string> {
      const loginCookie = await login(email);
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/select-tenant')
        .set('Cookie', loginCookie)
        .send({ tenantId })
        .expect(200);
      const cookies = res.headers['set-cookie'];
      return Array.isArray(cookies) ? cookies.join('; ') : String(cookies ?? loginCookie);
    }

    cookieA = await loginAndSelect(emailA, tenantA.id);
    cookieB = await loginAndSelect(emailB, tenantB.id);
  });

  afterAll(async () => {
    // Cascades limpam properties/leads/memberships; usuários à parte.
    await prisma.tenant.deleteMany({ where: { id: { in: [tenantA.id, tenantB.id] } } });
    await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    await app.close();
  });

  it('A enxerga o próprio imóvel', async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/properties/${propertyA.id}`)
      .set('Cookie', cookieA)
      .expect(200);
    expect(res.body.title).toBe('Casa secreta do A');
  });

  it('B NÃO lê imóvel do tenant A (404, sem vazamento de existência)', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/properties/${propertyA.id}`)
      .set('Cookie', cookieB)
      .expect(404);
  });

  it('B NÃO edita imóvel do tenant A', async () => {
    await request(app.getHttpServer())
      .patch(`/api/v1/properties/${propertyA.id}`)
      .set('Cookie', cookieB)
      .send({ title: 'hackeado' })
      .expect(404);

    const intact = await prisma.property.findUnique({ where: { id: propertyA.id } });
    expect(intact?.title).toBe('Casa secreta do A');
  });

  it('B NÃO lê lead do tenant A', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/leads/${leadA.id}`)
      .set('Cookie', cookieB)
      .expect(404);
  });

  it('listagem de leads do B não contém leads do A', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/leads')
      .set('Cookie', cookieB)
      .expect(200);
    const ids = (res.body.data as { id: string }[]).map((l) => l.id);
    expect(ids).not.toContain(leadA.id);
  });

  it('header x-tenant-id FORJADO não dá acesso sem membership (403)', async () => {
    // Sessão nova de B sem select-tenant: só o header aponta para o tenant A.
    const freshCookieB = await login(emailB);
    await request(app.getHttpServer())
      .get('/api/v1/properties')
      .set('Cookie', freshCookieB)
      .set('x-tenant-id', tenantA.id)
      .expect(403);
  });

  it('sem sessão, rota de tenant exige autenticação (401)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/properties')
      .set('x-tenant-id', tenantA.id)
      .expect(401);
  });

  it('B não acessa /platform sem isPlatformAdmin (403)', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/platform/tenants')
      .set('Cookie', cookieB)
      .expect(403);
  });
});
