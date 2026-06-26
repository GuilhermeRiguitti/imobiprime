import { getSite, listProperties } from '@/lib/api';
import { getSiteHost } from '@/lib/host';
import { Hero } from '@/components/hero';
import { PropertyCard } from '@/components/property-card';
import { LeadForm } from '@/components/lead-form';

export default async function HomePage() {
  const host = getSiteHost();
  const [site, properties] = await Promise.all([getSite(host), listProperties(host)]);

  if (!site) return null; // o layout já mostra "site indisponível"

  const items = properties?.data ?? [];

  return (
    <>
      <Hero site={site} />

      <section id="imoveis" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="mb-6 text-2xl font-bold">Imóveis disponíveis</h2>
        {items.length === 0 ? (
          <p className="text-black/50">Nenhum imóvel publicado ainda.</p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p) => (
              <PropertyCard key={p.id} property={p} />
            ))}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-md px-4 pb-4">
        <div className="rounded-[var(--brand-radius)] border border-black/5 bg-white p-6 shadow-sm">
          <LeadForm tenantId={site.tenant.id} title="Fale com a gente" />
        </div>
      </section>
    </>
  );
}
