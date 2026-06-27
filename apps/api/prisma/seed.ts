import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Seed idempotente. Por ora só popula mídia de placeholder (modo mock do
 * storage) nos imóveis que ainda não têm nenhuma — assim a galeria do admin
 * tem conteúdo para exibir/gerenciar antes de o R2 estar configurado.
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
  await seedPlaceholderMedia();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
