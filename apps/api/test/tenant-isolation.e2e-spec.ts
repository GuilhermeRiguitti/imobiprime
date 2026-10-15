import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as argon2 from 'argon2';
import { createHash } from 'crypto';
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
  let privacyA: { id: string };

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

  // IP do visitante repassado pelo site (ADR-027) — precisa existir antes do boot.
  const SITE_SECRET = 'e2e-site-secret-'.padEnd(40, 'x');
  process.env.SITE_API_SECRET = SITE_SECRET;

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
      data: {
        tenantId: tenantA.id,
        name: 'Lead do A',
        email: `titular-${run}@e2e.local`,
        consent: true,
      },
    });
    privacyA = await prisma.privacyRequest.create({
      data: {
        tenantId: tenantA.id,
        email: `titular-${run}@e2e.local`,
        type: 'DELETION',
        status: 'OPEN',
        verifiedAt: new Date(),
      },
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
  // ─── LGPD: pedidos de titular (ADR-025) ────────────────────────────────────

  it('B NÃO lê nem executa pedido LGPD do tenant A (404) e o lead do A fica intacto', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/privacy-requests/${privacyA.id}`)
      .set('Cookie', cookieB)
      .expect(404);
    await request(app.getHttpServer())
      .post(`/api/v1/privacy-requests/${privacyA.id}/anonymize`)
      .set('Cookie', cookieB)
      .expect(404);

    const lead = await prisma.lead.findUnique({ where: { id: leadA.id } });
    expect(lead?.name).toBe('Lead do A');
  });

  it('fluxo público: pedido → confirmação por token → aparece para o ADMIN do tenant', async () => {
    const email = `novo-titular-${run}@e2e.local`;
    await request(app.getHttpServer())
      .post('/api/v1/public/privacy-requests')
      .send({ host: `e2e-a-${run}`, email, type: 'ACCESS' })
      .expect(202);

    const created = await prisma.privacyRequest.findFirst({
      where: { tenantId: tenantA.id, email },
    });
    expect(created?.status).toBe('PENDING_VERIFICATION');
    // Só o hash fica no banco; o teste troca por um hash conhecido para simular o link.
    const token = 'f'.repeat(64);
    await prisma.privacyRequest.update({
      where: { id: created!.id },
      data: { verifyTokenHash: createHash('sha256').update(token).digest('hex') },
    });

    // Antes de confirmar, o pedido é invisível ao painel.
    await request(app.getHttpServer())
      .get(`/api/v1/privacy-requests/${created!.id}`)
      .set('Cookie', cookieA)
      .expect(404);

    const verified = await request(app.getHttpServer())
      .post('/api/v1/public/privacy-requests/verify')
      .send({ token })
      .expect(200);
    expect(verified.body.tenantName).toBe('Tenant A');

    const list = await request(app.getHttpServer())
      .get('/api/v1/privacy-requests')
      .set('Cookie', cookieA)
      .expect(200);
    expect((list.body as { id: string }[]).map((r) => r.id)).toContain(created!.id);

    // Token é de uso único.
    await request(app.getHttpServer())
      .post('/api/v1/public/privacy-requests/verify')
      .send({ token })
      .expect(400);
  });

  it('ADMIN do A anonimiza os dados do titular', async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/privacy-requests/${privacyA.id}/anonymize`)
      .set('Cookie', cookieA)
      .expect(200);
    expect(res.body.anonymizedLeads).toBe(1);

    const lead = await prisma.lead.findUnique({ where: { id: leadA.id } });
    expect(lead?.email).toBeNull();
    expect(lead?.name).toBe('Titular anonimizado');
  });
  // ─── Rate limit por visitante (ADR-027) ────────────────────────────────────

  it('rate limit do lead público conta por visitante, não pelo servidor do site', async () => {
    const post = (ip: string) =>
      request(app.getHttpServer())
        .post('/api/v1/leads')
        .set('x-tenant-id', tenantA.id)
        .set('x-site-secret', SITE_SECRET)
        .set('x-client-ip', ip)
        .send({ name: 'Visitante', consent: false });

    // Limite da rota: 5/min por IP. O visitante 1 estoura…
    for (let i = 0; i < 5; i++) await post('203.0.113.1').expect(201);
    await post('203.0.113.1').expect(429);
    // …e o visitante 2, vindo do MESMO servidor do site, não é afetado.
    await post('203.0.113.2').expect(201);
  });
});
