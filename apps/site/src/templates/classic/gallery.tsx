import Image from 'next/image';
import type { PropertyMedia } from '@/lib/types';
import { GlassBadge } from './parts';

const img = 'object-cover transition-transform duration-1000 ease-expo group-hover:scale-[1.04]';

/**
 * Quais miniaturas ocupam as duas colunas laterais, para a grade 2×2 da direita
 * nunca ficar com buraco: 1 → ela inteira; 2 → uma por linha; 3 → a última.
 */
function spansTwo(count: number, i: number): boolean {
  if (count === 1 || count === 2) return true;
  return count === 3 && i === 2;
}

/**
 * Galeria do detalhe. Mosaico sem respiro entre as fotos (lê como uma peça
 * só): capa em 2×2 e até 4 miniaturas ao lado em telas grandes; no mobile, a
 * capa e uma faixa deslizante. Sem lightbox por ora — isso exigiria client
 * component, e o ganho não paga o custo no SSR da vitrine.
 */
export function Gallery({ media, title }: { media: PropertyMedia[]; title: string }) {
  if (media.length === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-brand border border-line bg-surface-muted text-[11px] uppercase tracking-[0.2em] text-fg-subtle">
        Sem fotos
      </div>
    );
  }

  const [cover, ...rest] = media;
  const side = rest.slice(0, 4);
  const hidden = media.length - 1 - side.length;

  return (
    <div className="overflow-hidden rounded-brand">
      <div
        className={`grid gap-1.5 ${side.length > 0 ? 'lg:aspect-[16/9] lg:grid-cols-4 lg:grid-rows-2' : ''}`}
      >
        <div
          className={`group relative aspect-[4/3] overflow-hidden bg-surface-muted lg:aspect-auto ${
            side.length > 0 ? 'lg:col-span-2 lg:row-span-2' : 'lg:aspect-[16/9]'
          }`}
        >
          <Image
            src={cover.url}
            alt={cover.alt ?? title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className={img}
          />
          <div className="absolute bottom-3 left-3">
            <GlassBadge>
              <span className="tabular-nums">{media.length} {media.length === 1 ? 'foto' : 'fotos'}</span>
            </GlassBadge>
          </div>
        </div>

        {side.length > 0 && (
          <div className="no-scrollbar flex snap-x gap-1.5 overflow-x-auto lg:contents">
            {side.map((m, i) => {
              const last = i === side.length - 1 && hidden > 0;
              return (
                <div
                  key={m.id}
                  className={`group relative aspect-[4/3] w-2/5 flex-none snap-start overflow-hidden bg-surface-muted lg:aspect-auto lg:w-auto ${
                    spansTwo(side.length, i) ? 'lg:col-span-2' : ''
                  } ${side.length === 1 ? 'lg:row-span-2' : ''}`}
                >
                  <Image
                    src={m.url}
                    alt={m.alt ?? title}
                    fill
                    sizes="(max-width: 1024px) 40vw, 25vw"
                    className={img}
                  />
                  {last && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/45">
                      <span className="font-heading text-2xl font-medium tracking-tight text-white">
                        +{hidden}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
