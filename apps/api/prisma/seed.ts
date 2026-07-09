import { PrismaClient } from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

/**
 * Seed de DESENVOLVIMENTO — idempotente. Cria um cenário demo utilizável:
 * tenant ACTIVE + usuário ADMIN (senha argon2id) + branding + domínio local +
 * alguns imóveis, e ao final popula mídia de placeholder nos imóveis sem fotos.
 *
 * Rode com: pnpm --filter @imobimaster/api db:seed
 *
 * NÃO substitui o fluxo real de onboarding (Stripe → token → complete). Para
 * testar o onboarding ponta-a-ponta com o banco limpo, veja o ONBOARDING.md na
 * raiz do projeto (endpoint dev `POST /onboarding/dev/mock-checkout`).
 */

// Credenciais demo (sobrescrevíveis por env ao rodar o seed).
const DEMO = {
  tenantSlug: 'demo',
  tenantName: 'Imobiliária Demo',
  hostname: 'demo.localhost', // resolução por hostname no apps/site
  adminEmail: process.env.SEED_ADMIN_EMAIL ?? 'admin@demo.local',
  adminPassword: process.env.SEED_ADMIN_PASSWORD ?? 'demo1234',
  adminName: 'Administrador Demo',
};

const DEMO_PROPERTIES = [
  {
    title: 'Apartamento 2 quartos no Centro',
    description: 'Apartamento reformado, próximo ao comércio e transporte público.',
    type: 'APARTMENT',
    purpose: 'SALE',
    price: 450000,
    bedrooms: 2,
    bathrooms: 1,
    areaM2: 68,
    address: { city: 'São Paulo', state: 'SP', neighborhood: 'Centro' },
  },
  {
    title: 'Casa 3 quartos com quintal',
    description: 'Casa térrea com amplo quintal e vaga para 2 carros.',
    type: 'HOUSE',
    purpose: 'SALE',
    price: 720000,
    bedrooms: 3,
    bathrooms: 2,
    areaM2: 140,
    address: { city: 'Campinas', state: 'SP', neighborhood: 'Cambuí' },
  },
  {
    title: 'Sala comercial para locação',
    description: 'Sala comercial em edifício com portaria 24h e estacionamento.',
    type: 'COMMERCIAL',
    purpose: 'RENT',
    price: 3200,
    bedrooms: 0,
    bathrooms: 1,
    areaM2: 45,
    address: { city: 'São Paulo', state: 'SP', neighborhood: 'Pinheiros' },
  },
  {
    title: 'Terreno em condomínio fechado',
    description: 'Lote plano pronto para construir em condomínio com infraestrutura completa.',
    type: 'LAND',
    purpose: 'SALE',
    price: 280000,
    areaM2: 360,
    address: { city: 'Sorocaba', state: 'SP', neighborhood: 'Alphaville' },
  },
] as const;

/** Cria (ou reaproveita) o tenant demo, o admin, branding e domínio local. */
async function seedDemoTenant() {
  const tenant = await prisma.tenant.upsert({
    where: { slug: DEMO.tenantSlug },
    update: {},
    create: { slug: DEMO.tenantSlug, name: DEMO.tenantName, status: 'ACTIVE' },
  });

  // upsert com update vazio: se o usuário já existe, NÃO sobrescrevemos a senha.
  const existing = await prisma.user.findUnique({ where: { email: DEMO.adminEmail } });
  const passwordHash = existing?.passwordHash
    ? undefined
    : await argon2.hash(DEMO.adminPassword, { type: argon2.argon2id });

  // Em dev, o admin demo também é operador da plataforma (painel /platform).
  const user = await prisma.user.upsert({
    where: { email: DEMO.adminEmail },
    update: { isPlatformAdmin: true },
    create: {
      email: DEMO.adminEmail,
      name: DEMO.adminName,
      passwordHash,
      isPlatformAdmin: true,
    },
  });

  await prisma.membership.upsert({
    where: { userId_tenantId: { userId: user.id, tenantId: tenant.id } },
    update: { role: 'ADMIN' },
    create: { userId: user.id, tenantId: tenant.id, role: 'ADMIN' },
  });

  await prisma.branding.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: { tenantId: tenant.id },
  });

  await prisma.domain.upsert({
    where: { hostname: DEMO.hostname },
    update: {},
    create: { tenantId: tenant.id, hostname: DEMO.hostname, isPrimary: true, status: 'ACTIVE' },
  });

  console.log(`Seed: tenant "${tenant.slug}" pronto — admin ${DEMO.adminEmail}`);
  return tenant;
}

/** Cria imóveis demo se o tenant ainda não tiver nenhum (idempotente). */
async function seedDemoProperties(tenantId: string) {
  const count = await prisma.property.count({ where: { tenantId } });
  if (count > 0) {
    console.log(`Seed: tenant já possui ${count} imóvel(is) — pulando criação.`);
    return;
  }

  for (const p of DEMO_PROPERTIES) {
    await prisma.property.create({ data: { tenantId, ...p } });
  }
  console.log(`Seed: ${DEMO_PROPERTIES.length} imóveis demo criados.`);
}

/**
 * Popula mídia de placeholder (modo mock do storage) nos imóveis que ainda não
 * têm nenhuma — assim a galeria do admin tem conteúdo antes de o R2 estar pronto.
 */
async function seedPlaceholderMedia() {
  const properties = await prisma.property.findMany({
    where: { deletedAt: null, media: { none: {} } },
    select: { id: true, title: true },
  });

  if (properties.length === 0) {
    console.log('Seed: nenhum imóvel sem mídia — nada a popular.');
    return;
  }

  for (const property of properties) {
    const images = Array.from({ length: 3 }, (_, i) => ({
      propertyId: property.id,
      url: `https://picsum.photos/seed/${property.id}-${i}/1024/768`,
      alt: `${property.title} — foto ${i + 1}`,
      position: i,
    }));
    await prisma.propertyMedia.createMany({ data: images });
  }

  console.log(`Seed: mídia de placeholder adicionada a ${properties.length} imóvel(is).`);
}

async function main() {
  const tenant = await seedDemoTenant();
  await seedDemoProperties(tenant.id);
  await seedPlaceholderMedia();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
