import type { SiteConfig } from '@/lib/types';

export function Hero({ site }: { site: SiteConfig }) {
  const banner = site.branding?.banners?.[0];

  if (banner) {
    return (
      <section className="relative h-[42vh] min-h-[300px] w-full overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={banner.imageUrl}
          alt={banner.alt ?? site.tenant.name}
          className="h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-black/10" />
        <div className="absolute inset-0 mx-auto flex max-w-6xl flex-col justify-end px-4 pb-10 text-white">
          <h1 className="text-3xl font-bold sm:text-4xl">{site.tenant.name}</h1>
          <p className="mt-1 max-w-xl text-white/80">Encontre o imóvel ideal com a gente.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-[var(--brand-primary)] text-white">
      <div className="mx-auto max-w-6xl px-4 py-16">
        <h1 className="text-3xl font-bold sm:text-4xl">{site.tenant.name}</h1>
        <p className="mt-2 max-w-xl text-white/85">
          Os melhores imóveis para compra e locação.
        </p>
      </div>
    </section>
  );
}
