import { ListVideo } from 'lucide-react'
import type { MediaSummary } from '@/types/media'
import { cn } from '@/utils/cn'

/**
 * A fanned stack of up to three posters over a blurred backdrop of the first
 * item, so every list gets a distinct, cinematic cover without uploads.
 */
export function ListCover({ items, className }: { items: (MediaSummary | undefined)[]; className?: string }) {
  const posters = items.filter((i): i is MediaSummary => Boolean(i?.posterPath)).slice(0, 3)
  const backdrop = items.find((i) => i?.backdropPath)?.backdropPath ?? posters[0]?.posterPath

  return (
    <div className={cn('relative aspect-[16/9] overflow-hidden rounded-md bg-surface-2', className)}>
      {backdrop && <img src={backdrop} alt="" loading="lazy" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-50 blur-md" />}
      <div className="absolute inset-0 bg-gradient-to-t from-bg/90 via-bg/30 to-transparent" />
      {posters.length === 0 ? (
        <div className="absolute inset-0 flex items-center justify-center text-text-subtle">
          <ListVideo className="h-8 w-8" />
        </div>
      ) : (
        <div className="absolute inset-x-0 bottom-0 flex h-[85%] items-end justify-center">
          {posters.map((p, i) => {
            const offset = i - (posters.length - 1) / 2
            return (
              <img
                key={p.id}
                src={p.posterPath ?? ''}
                alt=""
                loading="lazy"
                style={{
                  transform: `translateX(${offset * 38}%) rotate(${offset * 7}deg) translateY(${Math.abs(offset) * 6}%)`,
                  zIndex: 10 - Math.abs(offset) * 2,
                }}
                className="absolute bottom-[-8%] h-full w-auto rounded-sm shadow-xl shadow-black/50 ring-1 ring-white/10 transition-transform duration-300 group-hover:-translate-y-1"
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
