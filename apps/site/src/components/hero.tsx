import Link from 'next/link';
import type { Banner, SiteConfig } from '@/lib/types';

/**
 * Hero da home. Usa os banners do Branding: um vira imagem única, vários viram
 * uma faixa deslizante com scroll-snap (sem JS, compatível com Server Component).
 * Sem banner nenhum, cai num bloco com a cor primária do tenant.
 */
export function Hero({ site }: { site: SiteConfig }) {
  const banners = (site.branding?.banners ?? []).filter((b) => !!b?.imageUrl);

  if (banners.length === 0) {
    return (
      <section className="bg-brand text-on-brand">
        <div className="mx-auto max-w-6xl px-4 py-16">
          <h1 className="font-heading text-3xl font-bold sm:text-4xl">{site.tenant.name}</h1>
          <p className="mt-2 max-w-xl opacity-85">
            Os melhores imóveis para compra e locação.
          </p>
        </div>
      </section>
    );
  }

  if (banners.length === 1) {
    return <BannerSlide banner={banners[0]} site={site} />;
  }

  return (
    <section aria-label="Destaques" className="relative">
      <div className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth">
        {banners.map((banner, i) => (
          <div key={`${banner.imageUrl}-${i}`} className="w-full flex-none snap-center">
            <BannerSlide banner={banner} site={site} showTitle={i === 0} />
          </div>
        ))}
      </div>
    </section>
  );
}

function BannerSlide({
  banner,
  site,
  showTitle = true,
}: {
  banner: Banner;
  site: SiteConfig;
  showTitle?: boolean;
}) {
  const content = (
    <div className="relative h-[42vh] min-h-[300px] w-full overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={banner.imageUrl}
        alt={banner.alt ?? site.tenant.name}
        className="h-full w-full object-cover"
      />
      {/* Scrim fixo: o texto abaixo é sempre claro, independente da paleta. */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-black/10" />
      {showTitle && (
        <div className="absolute inset-0 mx-auto flex max-w-6xl flex-col justify-end px-4 pb-10 text-white">
          <h1 className="font-heading text-3xl font-bold sm:text-4xl">{site.tenant.name}</h1>
          <p className="mt-1 max-w-xl text-white/85">Encontre o imóvel ideal com a gente.</p>
        </div>
      )}
    </div>
  );

  if (!banner.link) return <section>{content}</section>;

  return (
    <section>
      <Link href={banner.link} className="block">
        {content}
      </Link>
    </section>
  );
}
