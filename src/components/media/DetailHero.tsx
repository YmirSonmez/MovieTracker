import type { CSSProperties, ReactNode } from 'react'
import { Star } from 'lucide-react'
import { usePageAmbient } from '@/hooks/useAmbientColor'
import { useTilt } from '@/hooks/useTilt'

interface DetailHeroProps {
  backdropPath: string | null
  posterPath: string | null
  title: string
  originalTitle?: string
  metaLine: string
  genres: string[]
  voteAverage: number | null
  actions: ReactNode
  statusBadge?: ReactNode
  /** Personal "% match", shown beside the rating. */
  match?: ReactNode
}

/**
 * The cinematic top of a movie/show page: a slowly settling backdrop, the
 * poster leaning toward the pointer, and the whole page lit in the title's
 * own color (sampled from its art - see usePageAmbient).
 */
export function DetailHero({
  backdropPath,
  posterPath,
  title,
  originalTitle,
  metaLine,
  genres,
  voteAverage,
  actions,
  statusBadge,
  match,
}: DetailHeroProps) {
  const color = usePageAmbient(backdropPath ?? posterPath)
  const tilt = useTilt(9)
  const amb = { '--amb': color ?? 'var(--color-accent)' } as CSSProperties

  return (
    <div className="flex flex-col" style={amb}>
      <div className="relative h-64 w-full overflow-hidden rounded-lg bg-surface-2 sm:h-96 lg:h-[30rem]">
        {backdropPath && (
          <img src={backdropPath} alt="" fetchPriority="high" className="hero-drift h-full w-full object-cover" />
        )}
        {/* The title's own color, washed over the image's top corner. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 mix-blend-soft-light transition-opacity duration-1000"
          style={{ background: 'radial-gradient(80% 90% at 85% 0%, color-mix(in srgb, var(--amb) 70%, transparent), transparent 70%)', opacity: color ? 1 : 0 }}
        />
        {/* from-30% keeps the bottom band fully opaque - it sits behind the
            overlapping poster row below, so nothing busy in the backdrop
            (a caption baked into a photo) ever shows through. */}
        <div className="absolute inset-0 bg-gradient-to-t from-bg from-30% via-bg/45 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-r from-bg/60 via-transparent to-transparent" />
      </div>

      {/* Backdrop above is `relative`, which makes it a positioned box that
          paints after static siblings regardless of DOM order. This row
          overlaps the backdrop (negative margin) and must also be
          positioned, or its content silently renders underneath it. */}
      <div className="relative -mt-24 flex flex-col gap-4 px-1 sm:-mt-40 sm:flex-row sm:items-end sm:gap-8 sm:px-6">
        <div className="tilt relative w-32 shrink-0 sm:w-52 lg:w-60" {...tilt}>
          <div
            aria-hidden="true"
            className="absolute -inset-3 -z-10 rounded-[28px] opacity-70 blur-2xl transition-[background-color] duration-1000"
            style={{ backgroundColor: 'color-mix(in srgb, var(--amb) 55%, transparent)' }}
          />
          <div className="relative overflow-hidden rounded-lg bg-surface-2 shadow-2xl shadow-black/60 ring-1 ring-white/15">
            <div className="aspect-2/3 w-full">{posterPath && <img src={posterPath} alt="" className="h-full w-full object-cover" />}</div>
            <span aria-hidden="true" className="tilt-glare" />
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-4 pb-1">
          <div>
            <div className="mb-2 flex flex-wrap items-center gap-2">
              {statusBadge}
              {voteAverage != null && voteAverage > 0 && (
                <span className="flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-0.5 font-mono text-sm text-accent ring-1 ring-white/10 backdrop-blur-md">
                  <Star className="h-3.5 w-3.5" fill="currentColor" />
                  {voteAverage.toFixed(1)}
                </span>
              )}
              {match}
            </div>
            <h1 className="text-3xl font-extrabold leading-[1.05] tracking-tight text-text text-balance [text-shadow:0_2px_30px_rgb(0_0_0/0.45)] sm:text-5xl">
              {title}
            </h1>
            {originalTitle && originalTitle !== title && <p className="mt-1 text-sm text-text-subtle">{originalTitle}</p>}
            <p className="mt-2 text-sm text-text-muted">{metaLine}</p>
            {genres.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {genres.map((g) => (
                  <span
                    key={g}
                    className="rounded-full border px-2.5 py-0.5 text-xs font-medium text-text transition-colors duration-1000"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--amb) 40%, transparent)',
                      backgroundColor: 'color-mix(in srgb, var(--amb) 14%, transparent)',
                    }}
                  >
                    {g}
                  </span>
                ))}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </div>
      </div>
    </div>
  )
}
