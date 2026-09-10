import type { Property, SiteConfig } from '@/lib/types';
import { Container, Section, SectionHeading, ButtonLink, EmptyState } from '@/components/ui';
import { LeadForm } from '@/components/lead-form';
import { PROPERTY_TYPES } from '@/lib/property';
import { Hero } from './hero';
import { PropertyCard } from './property-card';

export function Home({ site, properties }: { site: SiteConfig; properties: Property[] }) {
  const featured = properties.slice(0, 6);

  return (
    <>
      <Hero site={site} />

      <Section id="imoveis">
        <Container>
          <SectionHeading
            title="Imóveis disponíveis"
            description="Uma seleção do que temos à venda e para locação."
            action={
              <ButtonLink href="/imoveis" variant="outline" size="sm">
                Ver todos
              </ButtonLink>
            }
          />

          {featured.length === 0 ? (
            <EmptyState
              title="Nenhum imóvel publicado ainda"
              description="Assim que os primeiros imóveis forem cadastrados, eles aparecem aqui."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((p, i) => (
                <PropertyCard key={p.id} property={p} priority={i < 3} />
              ))}
            </div>
          )}
        </Container>
      </Section>

      <Section tone="muted">
        <Container>
          <SectionHeading title="Busque por tipo" description="Vá direto ao que você procura." />
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {PROPERTY_TYPES.map(([value, label]) => (
              <ButtonLink
                key={value}
                href={`/imoveis?type=${value}`}
                variant="outline"
                className="justify-center bg-surface py-4"
              >
                {label}
              </ButtonLink>
            ))}
          </div>
        </Container>
      </Section>

      <Section id="contato">
        <Container>
          <div className="grid items-start gap-10 lg:grid-cols-2">
            <div>
              <h2 className="font-heading text-title font-bold">Fale com a nossa equipe</h2>
              <p className="mt-3 max-w-md text-fg-muted">
                Conte o que você procura — bairro, faixa de preço, número de quartos — e nós
                retornamos com as melhores opções disponíveis.
              </p>
            </div>
            <div className="rounded-brand border border-line bg-surface p-6 shadow-card">
              <LeadForm tenantId={site.tenant.id} title="Envie sua mensagem" />
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
