import Link from 'next/link';
import type { Banner, SiteConfig } from '@/lib/types';
import { Container } from '@/components/ui';
import { SearchForm } from './search-form';

/**
 * Hero da home: imagem do tenant (ou bloco na cor da marca) com a busca em
 * primeiro plano — a ação principal de quem procura imóvel.
 *
 * Com vários banners, vira uma faixa deslizante com scroll-snap (sem JS) e a
 * busca fica logo abaixo, para não competir com o carrossel.
 */
export function Hero({ site }: { site: SiteConfig }) {
  const banners = (site.branding?.banners ?? []).filter((b) => !!b?.imageUrl);
  const tagline = 'Encontre o imóvel certo para o seu próximo capítulo.';

  if (banners.length > 1) {
    return (
      <>
        <section aria-label="Destaques">
          <div className="flex snap-x snap-mandatory overflow-x-auto scroll-smooth">
            {banners.map((banner, i) => (
              <div key={`${banner.imageUrl}-${i}`} className="w-full flex-none snap-center">
                <BannerImage banner={banner} name={site.tenant.name} />
              </div>
            ))}
          </div>
        </section>
        <Container className="-mt-10 relative z-10 pb-2">
          <SearchForm />
        </Container>
      </>
    );
  }

  const banner = banners[0];

  return (
    <section className="relative">
      {banner ? (
        <div className="absolute inset-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={banner.imageUrl}
            alt={banner.alt ?? site.tenant.name}
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/55 to-black/70" />
        </div>
      ) : (
        <div className="absolute inset-0 bg-brand" />
      )}

      <Container className="relative py-14 sm:py-20">
        <div className={banner ? 'text-white' : 'text-on-brand'}>
          <h1 className="max-w-2xl font-heading text-display font-bold">{site.tenant.name}</h1>
          <p className="mt-3 max-w-xl text-base opacity-90 sm:text-lg">{tagline}</p>
        </div>
        <div className="mt-8">
          <SearchForm />
        </div>
      </Container>
    </section>
  );
}

function BannerImage({ banner, name }: { banner: Banner; name: string }) {
  const img = (
    <div className="relative h-[38vh] min-h-[260px] w-full overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.imageUrl} alt={banner.alt ?? name} className="h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
    </div>
  );
  return banner.link ? (
    <Link href={banner.link} className="block">
      {img}
    </Link>
  ) : (
    img
  );
}
