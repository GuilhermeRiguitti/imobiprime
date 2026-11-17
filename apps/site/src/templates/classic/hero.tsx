import Link from 'next/link';
import type { Banner, Property, SiteConfig } from '@/lib/types';
import { Container } from '@/components/ui';
import { SearchForm } from './search-form';
import { ArrowLink, Eyebrow, GlassBadge, pad } from './parts';

const HEADLINE = ['O endereço certo', 'para o seu próximo', 'capítulo.'];
const LEAD =
  'Compra, venda e locação com curadoria de quem conhece cada rua. Comece pela busca ou fale direto com a nossa equipe.';

/**
 * Hero da home: foto em tela cheia com zoom lento, título revelado por máscara
 * e a busca ancorada na borda inferior — a ação principal de quem procura imóvel.
 *
 * Origem da imagem, em ordem: banner do tenant → capa do primeiro imóvel →
 * bloco na cor da marca. Assim um tenant recém-criado, que ainda não subiu
 * banner, já abre com foto de verdade em vez de uma faixa de cor.
 *
 * Com vários banners, vira uma faixa deslizante com scroll-snap (sem JS).
 */
export function Hero({ site, properties }: { site: SiteConfig; properties: Property[] }) {
  const banners = (site.branding?.banners ?? []).filter((b) => !!b?.imageUrl);

  if (banners.length > 1) {
    return (
      <>
        <section aria-label="Destaques" className="relative">
          <h1 className="sr-only">{site.tenant.name}</h1>
          <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto scroll-smooth">
            {banners.map((banner, i) => (
              <div key={`${banner.imageUrl}-${i}`} className="w-full flex-none snap-center">
                <BannerSlide banner={banner} name={site.tenant.name} index={i} total={banners.length} />
              </div>
            ))}
          </div>
        </section>
        <Container className="relative z-10 -mt-12 sm:-mt-16">
          <SearchForm />
        </Container>
      </>
    );
  }

  // De trás para frente: o primeiro imóvel já é o card de destaque da home, e a
  // mesma foto duas vezes na primeira dobra parece descuido.
  const fallback = [...properties].reverse().find((p) => p.media[0])?.media[0]?.url;
  const image = banners[0]?.imageUrl ?? fallback;
  const alt = banners[0]?.alt ?? site.tenant.name;
  const onPhoto = !!image;

  return (
    <>
      <section className={`relative isolate overflow-hidden ${onPhoto ? 'grain' : ''}`}>
        {onPhoto ? (
          <div className="absolute inset-0 -z-10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt={alt} className="ken-burns h-full w-full object-cover" />
            {/* Scrim: escurece o topo (header transparente) e a base (texto). */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/15 to-black/75" />
            {/* Zona calma à esquerda: banner de imobiliária costuma ser arte com
                texto próprio, e o título não pode disputar com ela. */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
          </div>
        ) : (
          <div className="absolute inset-0 -z-10 bg-brand">
            {/* Linhas-guia da grade: dão estrutura ao bloco de cor. */}
            <div
              aria-hidden="true"
              className="mx-auto grid h-full max-w-site grid-cols-4 text-on-brand opacity-15 lg:grid-cols-12"
            >
              <div className="border-x border-current lg:col-span-3" />
              <div className="col-span-2 border-r border-current lg:col-span-6" />
              <div className="border-r border-current lg:col-span-3" />
            </div>
          </div>
        )}

        <Container
          className={`flex min-h-[82svh] flex-col justify-end pb-24 pt-32 sm:pb-28 ${
            onPhoto ? 'text-white' : 'text-on-brand'
          }`}
        >
          <Eyebrow className="fade-rise opacity-80 [animation-delay:150ms]">
            <span aria-hidden="true" className="h-px w-8 bg-current" />
            {site.tenant.name}
          </Eyebrow>

          <h1 className="mt-6 max-w-5xl font-heading text-hero font-medium">
            <span className="sr-only">{site.tenant.name} — </span>
            {HEADLINE.map((line, i) => (
              <span key={line} className="mask">
                <span className="mask-rise" style={{ animationDelay: `${200 + i * 110}ms` }}>
                  {line}
                </span>
              </span>
            ))}
          </h1>

          <div className="mt-8 flex flex-col gap-8 sm:flex-row sm:items-end sm:justify-between">
            <p className="fade-rise max-w-md text-base leading-relaxed opacity-85 [animation-delay:650ms] sm:text-lg">
              {LEAD}
            </p>
            <div className="fade-rise flex gap-6 [animation-delay:800ms]">
              <ArrowLink href="/imoveis?purpose=SALE">Comprar</ArrowLink>
              <ArrowLink href="/imoveis?purpose=RENT">Alugar</ArrowLink>
            </div>
          </div>
        </Container>
      </section>

      <Container className="fade-rise relative z-10 -mt-12 [animation-delay:500ms] sm:-mt-14">
        <SearchForm />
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
    <div className="grain relative h-[66svh] min-h-[320px] w-full overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={banner.imageUrl}
        alt={banner.alt ?? name}
        className="ken-burns h-full w-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-black/60" />
      <div className="absolute bottom-20 right-4 sm:bottom-24 sm:right-8">
        <GlassBadge>
          <span className="tabular-nums">
            {pad(index + 1)} / {pad(total)}
          </span>
        </GlassBadge>
      </div>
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
