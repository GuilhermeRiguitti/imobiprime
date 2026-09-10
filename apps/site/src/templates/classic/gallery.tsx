import Image from 'next/image';
import type { PropertyMedia } from '@/lib/types';

/**
 * Galeria do detalhe. A capa domina; as demais entram como mosaico ao lado em
 * telas grandes e como faixa deslizante no mobile. Sem lightbox por ora — isso
 * exigiria client component, e o ganho não paga o custo no SSR da vitrine.
 */
export function Gallery({ media, title }: { media: PropertyMedia[]; title: string }) {
  if (media.length === 0) {
    return (
      <div className="flex aspect-[16/10] items-center justify-center rounded-brand border border-line bg-surface-muted text-fg-subtle">
        Sem fotos
      </div>
    );
  }

  const [cover, ...rest] = media;
  const side = rest.slice(0, 4);

  return (
    <div className="space-y-3">
      <div className={`grid gap-3 ${side.length > 0 ? 'sm:grid-cols-[2fr_1fr]' : ''}`}>
        <div className="relative aspect-[16/10] w-full overflow-hidden rounded-brand bg-surface-muted">
          <Image
            src={cover.url}
            alt={cover.alt ?? title}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="object-cover"
          />
        </div>

        {side.length > 0 && (
          <div className="grid grid-cols-4 gap-3 sm:grid-cols-2">
            {side.map((m) => (
              <div
                key={m.id}
                className="relative aspect-square w-full overflow-hidden rounded-brand bg-surface-muted"
              >
                <Image
                  src={m.url}
                  alt={m.alt ?? title}
                  fill
                  sizes="(max-width: 640px) 25vw, 20vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {media.length > 5 && <p className="text-xs text-fg-subtle">+{media.length - 5} foto(s)</p>}
    </div>
  );
}
