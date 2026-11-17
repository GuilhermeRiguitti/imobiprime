import Link from 'next/link';
import type { Banner, Property, SiteConfig } from '@/lib/types';
import { contentOf } from '@/lib/contact';
import { locationsOf } from '@/lib/property';
import { Container } from '@/components/ui';
import { SearchForm } from './search-form';

/**
 * Topo da home: foto + título + busca. A busca é a ação principal de quem
 * procura imóvel, então fica colada ao hero e aparece na primeira tela também
 * no celular.
 *
 * Texto: só o que o tenant escreveu (ADR-031). Sem título cadastrado, o H1 é o
 * nome da imobiliária; sem subtítulo, não há subtítulo.
 *
 * Origem da imagem, em ordem: banner do tenant → capa de um imóvel → bloco na
 * cor da marca. Com vários banners, vira faixa deslizante com scroll-snap (sem
 * JS), e o título sai de cima da foto — banner costuma ser arte com texto
 * próprio, e os dois não podem disputar.
 */
export function Hero({ site, properties }: { site: SiteConfig; properties: Property[] }) {
  const { heroTitle, heroSubtitle } = contentOf(site);
  const title = heroTitle ?? site.tenant.name;
  const banners = (site.branding?.banners ?? []).filter((b) => !!b?.imageUrl);
  const locations = locationsOf(properties);

  if (banners.length > 1) {
    return (
      <>
        <section aria-label="Banners" className="relative">
          <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth">
            {banners.map((banner, i) => (
              <div key={`${banner.imageUrl}-${i}`} className="w-full flex-none snap-center">
                <BannerSlide
                  banner={banner}
                  name={site.tenant.name}
                  index={i}
                  total={banners.length}
                />
              </div>
            ))}
          </div>
        </section>
        <Container className="relative z-10 -mt-10 sm:-mt-14">
          {heroTitle ? (
            <div className="mb-3 rounded-brand border border-line bg-bg p-5 sm:p-6">
              <h1 className="font-heading text-display font-semibold">{heroTitle}</h1>
              {heroSubtitle && <p className="mt-2 max-w-2xl text-fg-muted">{heroSubtitle}</p>}
            </div>
          ) : (
            <h1 className="sr-only">{title}</h1>
          )}
          <SearchForm locations={locations} />
        </Container>
      </>
    );
  }

  // De trás para frente: os primeiros imóveis já aparecem na grade logo abaixo,
  // e a mesma foto duas vezes na primeira tela parece descuido.
  const fallback = [...properties].reverse().find((p) => p.media[0])?.media[0]?.url;
  const image = banners[0]?.imageUrl ?? fallback;
  const alt = banners[0]?.alt ?? '';
  const onPhoto = !!image;

  const photo = onPhoto ? (
    <div className="absolute inset-0 -z-10">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt={alt} className="h-full w-full object-cover" />
      {/* Scrim: garante leitura do título sobre qualquer foto e do header transparente. */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/40" />
    </div>
  ) : (
    <div className="absolute inset-0 -z-10 bg-brand" />
  );

  const body = (
    <Container
      className={`flex min-h-[340px] flex-col justify-end pb-20 pt-28 sm:min-h-[460px] sm:pb-24 lg:min-h-[520px] ${
        onPhoto ? 'text-white' : 'text-on-brand'
      }`}
    >
      <h1 className="fade-rise max-w-3xl font-heading text-display font-semibold">{title}</h1>
      {heroSubtitle && (
        <p className="fade-rise mt-3 max-w-2xl text-base leading-relaxed opacity-90 [animation-delay:120ms] sm:text-lg">
          {heroSubtitle}
        </p>
      )}
    </Container>
  );

  const link = banners[0]?.link;

  return (
    <>
      <section className="relative isolate overflow-hidden">
        {photo}
        {body}
        {/* Link do banner cobre a foto, mas fica atrás do texto (que é selecionável). */}
        {link && (
          <Link
            href={link}
            className="absolute inset-0 -z-[5]"
            aria-label={alt || 'Ver destaque'}
          />
        )}
      </section>
      <Container className="fade-rise relative z-10 -mt-12 [animation-delay:200ms] sm:-mt-14">
        <SearchForm locations={locations} />
      </Container>
    </>
  );
}

function BannerSlide({
  banner,
  name,
  index,
  total,
}: {
  banner: Banner;
  name: string;
  index: number;
  total: number;
}) {
  const img = (
    <div className="relative h-[52svh] min-h-[280px] w-full overflow-hidden sm:h-[60svh]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={banner.imageUrl} alt={banner.alt ?? name} className="h-full w-full object-cover" />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/45 to-transparent" />
      <span className="absolute bottom-16 right-4 rounded-full bg-black/65 px-2.5 py-1 text-xs font-semibold tabular-nums text-white sm:bottom-20 sm:right-8">
        {index + 1} de {total}
      </span>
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
