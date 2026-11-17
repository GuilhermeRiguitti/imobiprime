import Link from 'next/link';
import Image from 'next/image';
import type { Property, SiteConfig } from '@/lib/types';
import { Container, EmptyState } from '@/components/ui';
import { LeadForm } from '@/components/lead-form';
import { formatPrice } from '@/lib/branding';
import { formatLocation, PROPERTY_TYPES, PURPOSE_LABEL } from '@/lib/property';
import { Hero } from './hero';
import { PropertyCard, specsOf } from './property-card';
import { ArrowLink, ArrowUpRight, Eyebrow, GlassBadge, SectionIntro, pad } from './parts';

/** Imóvel em destaque + 4 = duas linhas cheias na grade de 3 colunas. */
const FEATURED_WITH_HERO = 5;

export function Home({ site, properties }: { site: SiteConfig; properties: Property[] }) {
  const withFeature = properties.length >= FEATURED_WITH_HERO;
  const [first, ...others] = properties;
  // Sem destaque, só linhas cheias de 3 (o resto está em "Ver todos"): um card
  // órfão numa linha quebra a grade.
  const plain = properties.length < 3 ? properties.length : Math.min(6, properties.length - (properties.length % 3));
  const featured = withFeature ? others.slice(0, FEATURED_WITH_HERO - 1) : properties.slice(0, plain);
  const cities = distinctCities(properties);
  const social = site.branding?.socialLinks ?? {};
  const whatsapp = social.whatsapp?.replace(/\D/g, '');

  return (
    <>
      <Hero site={site} properties={properties} />

      {cities.length >= 3 && <CityMarquee cities={cities} />}

      <section id="imoveis" className="py-20 sm:py-28">
        <Container>
          <SectionIntro
            index="01"
            label="Destaques"
            title="Imóveis selecionados"
            description="Uma curadoria do que temos à venda e para locação agora."
            action={<ArrowLink href="/imoveis">Ver todos os imóveis</ArrowLink>}
          />

          {properties.length === 0 ? (
            <EmptyState
              title="Nenhum imóvel publicado ainda"
              description="Assim que os primeiros imóveis forem cadastrados, eles aparecem aqui."
            />
          ) : (
            <div className="grid grid-cols-1 gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {withFeature && <FeatureCard property={first} />}
              {featured.map((p, i) => (
                <PropertyCard key={p.id} property={p} priority={!withFeature && i < 3} />
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="pb-20 sm:pb-28">
        <Container>
          <SectionIntro
            index="02"
            label="Explore"
            title="Do jeito que você procura"
            action={
              <div className="flex gap-6">
                <ArrowLink href="/imoveis?purpose=SALE">Comprar</ArrowLink>
                <ArrowLink href="/imoveis?purpose=RENT">Alugar</ArrowLink>
              </div>
            }
          />
          <ul className="border-t border-line">
            {PROPERTY_TYPES.map(([value, label], i) => (
              <li key={value} className="border-b border-line">
                <Link
                  href={`/imoveis?type=${value}`}
                  className="group grid grid-cols-[3rem_1fr_auto] items-center gap-4 py-5 transition-colors duration-500 hover:bg-surface sm:grid-cols-[1fr_9fr_auto] sm:py-7 lg:grid-cols-12"
                >
                  <span className="pl-2 text-[11px] font-medium tabular-nums tracking-[0.2em] text-fg-subtle lg:col-span-3">
                    {pad(i + 1)}
                  </span>
                  <span className="font-heading text-[clamp(1.75rem,1.2rem+2.4vw,3.25rem)] font-medium leading-none tracking-[-0.03em] transition-transform duration-700 ease-expo group-hover:translate-x-3 lg:col-span-8">
                    {label}
                  </span>
                  <span className="flex h-11 w-11 items-center justify-center justify-self-end rounded-full border border-line text-fg-muted transition duration-500 ease-expo group-hover:rotate-45 group-hover:border-fg group-hover:bg-fg group-hover:text-bg lg:col-span-1">
                    <ArrowUpRight />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <section id="contato" className="border-t border-line bg-surface py-20 sm:py-28">
        <Container>
          <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
            <div className="lg:col-span-5">
              <Eyebrow className="text-fg-subtle">
                <span className="tabular-nums text-fg">03</span>
                <span aria-hidden="true" className="h-px w-8 bg-line" />
                Contato
              </Eyebrow>
              <h2 className="mt-6 font-heading text-display font-medium">
                Conte o que você procura. A gente encontra.
              </h2>
              <p className="mt-5 max-w-md leading-relaxed text-fg-muted">
                Bairro, faixa de preço, número de quartos — com esses detalhes nossa equipe volta
                com as opções que fazem sentido para você.
              </p>
              {(whatsapp || social.instagram) && (
                <div className="mt-10 flex flex-wrap gap-6">
                  {whatsapp && (
                    <ArrowLink href={`https://wa.me/${whatsapp}`} external>
                      WhatsApp
                    </ArrowLink>
                  )}
                  {social.instagram && (
                    <ArrowLink href={social.instagram} external>
                      Instagram
                    </ArrowLink>
                  )}
                </div>
              )}
            </div>
            <div className="rounded-brand border border-line bg-bg p-6 sm:p-10 lg:col-span-7">
              <LeadForm tenantId={site.tenant.id} title="Envie sua mensagem" />
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}

/**
 * Destaque largo, com o texto sobre a foto. Ocupa duas colunas da grade — é o
 * que quebra o ritmo de "grade de cards iguais" típico de vitrine genérica.
 */
function FeatureCard({ property }: { property: Property }) {
  const cover = property.media[0]?.url;
  const location = formatLocation(property.address);
  const specs = specsOf(property);

  return (
    <Link
      href={`/imoveis/${property.id}`}
      className="reveal group relative isolate flex min-h-[420px] flex-col justify-end overflow-hidden rounded-brand bg-surface-muted p-6 text-white sm:col-span-2 sm:p-8"
    >
      {cover && (
        <Image
          src={cover}
          alt={property.title}
          fill
          priority
          sizes="(max-width: 1024px) 100vw, 66vw"
          className="-z-10 object-cover transition-transform duration-1000 ease-expo group-hover:scale-[1.04]"
        />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

      <div className="absolute left-6 top-6 flex gap-1.5 sm:left-8 sm:top-8">
        <GlassBadge>Destaque</GlassBadge>
        <GlassBadge>{PURPOSE_LABEL[property.purpose] ?? property.purpose}</GlassBadge>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-lg">
          {location && (
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/75">
              {location}
            </p>
          )}
          <h3 className="mt-2 font-heading text-[clamp(1.6rem,1.2rem+1.6vw,2.5rem)] font-medium leading-[1.05] tracking-[-0.03em]">
            {property.title}
          </h3>
          <p className="mt-4 text-sm tabular-nums text-white/80">
            <span className="font-heading text-xl font-semibold text-white">
              {formatPrice(property.price, property.purpose)}
            </span>
            {specs.length > 0 && <span className="ml-3">{specs.join(' · ')}</span>}
          </p>
        </div>
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-black transition-transform duration-500 ease-expo group-hover:rotate-45">
          <ArrowUpRight className="h-5 w-5" />
        </span>
      </div>
    </Link>
  );
}

function distinctCities(properties: Property[]): string[] {
  const seen = new Map<string, string>();
  for (const p of properties) {
    const city = p.address?.city?.trim();
    if (city && !seen.has(city.toLowerCase())) seen.set(city.toLowerCase(), city);
  }
  return [...seen.values()];
}

/** Faixa contínua das cidades com imóvel — dado real, não decoração. */
function CityMarquee({ cities }: { cities: string[] }) {
  // A trilha anda -50% e recomeça sem salto, então cada metade precisa ser
  // mais larga que a tela: repete a lista até ~12 itens por metade.
  const half = Array.from({ length: Math.ceil(12 / cities.length) }, () => cities).flat();
  const loop = [...half, ...half];
  return (
    <nav aria-label="Imóveis por cidade" className="marquee overflow-hidden border-b border-line py-5">
      <ul className="marquee-track">
        {loop.map((city, i) => (
          <li key={`${city}-${i}`} aria-hidden={i >= cities.length || undefined}>
            <Link
              href={`/imoveis?city=${encodeURIComponent(city)}`}
              // Só a primeira ocorrência de cada cidade entra na navegação por teclado.
              tabIndex={i >= cities.length ? -1 : undefined}
              className="flex items-center gap-8 px-4 text-[11px] font-medium uppercase tracking-[0.24em] text-fg-muted transition-colors hover:text-fg"
            >
              {city}
              <span aria-hidden="true" className="h-1 w-1 rounded-full bg-brand" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
