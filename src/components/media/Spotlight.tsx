import { useEffect, useState } from 'react'
import { Bookmark, Check, Info, Sparkles, Star, EyeOff } from 'lucide-react'
import type { MediaSummary } from '@/types/media'
import { useLibraryStore } from '@/store/libraryStore'
import { useLibraryActions } from '@/hooks/useLibraryActions'
import { genreName } from '@/data/genres'
import { cn } from '@/utils/cn'
import { DetailLink } from './DetailLink'
import { usePageAmbient } from '@/hooks/useAmbientColor'

const ROTATE_MS = 8000

interface SpotlightProps {
  items: MediaSummary[]
  /** Small label above the title, e.g. "Senin için". */
  eyebrow: string
  /** Optional per-title "why", shown under the title. */
  reasons?: Record<string, string>
}

/**
 * A wide, cinematic banner at the top of Home and Discover: one title at a
 * time over its backdrop, cycling through a handful of picks. Pauses while
 * hovered or focused so nothing moves under the pointer.
 */
export function Spotlight({ items, eyebrow, reasons }: SpotlightProps) {
  const picks = items.filter((i) => i.backdropPath || i.posterPath).slice(0, 5)
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const current = picks[Math.min(index, picks.length - 1)]
  const entry = useLibraryStore((s) => (current ? s.entries[current.id] : undefined))
  const { addToWatchlist, removeFromWatchlist, markWatched, dismiss } = useLibraryActions()
  // The whole page glows in the current pick's color.
  usePageAmbient(current ? (current.backdropPath ?? current.posterPath) : null)
  // Normally the filling dot's animation moves the carousel on (so pausing
  // on hover resumes where it was); with reduced motion, a plain timer.
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (!reduced || paused || picks.length < 2) return
    const id = setInterval(() => setIndex((i) => (i + 1) % picks.length), ROTATE_MS)
    return () => clearInterval(id)
  }, [reduced, paused, picks.length])

  if (!current) return null
  const planned = entry?.status === 'planned'
  const meta = [current.mediaType === 'tv' ? 'Dizi' : 'Film', current.year, ...current.genreIds.slice(0, 2).map(genreName)].filter(Boolean)

  return (
    <section
      aria-roledescription="carousel"
      aria-label={eyebrow}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      className="relative isolate flex min-h-[400px] overflow-hidden rounded-lg border border-border/60 bg-surface-2 shadow-2xl shadow-black/30 sm:min-h-[420px]"
    >
      {picks.map((item, i) => (
        <img
          key={item.id}
          src={item.backdropPath ?? item.posterPath ?? undefined}
          alt=""
          aria-hidden="true"
          loading={i === 0 ? 'eager' : 'lazy'}
          decoding="async"
          className={cn(
            'absolute inset-0 -z-10 h-full w-full object-cover transition-[opacity,transform] duration-[1200ms] ease-out',
            i === index ? 'scale-100 opacity-100' : 'scale-105 opacity-0',
          )}
        />
      ))}
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/50 to-bg/10" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-bg/90 via-bg/40 to-transparent" />

      <div key={current.id} className="spotlight-in flex max-w-2xl flex-1 flex-col justify-end gap-3 p-5 pt-14 sm:p-8">
        <span className="w-fit rounded-full border border-accent/30 bg-accent/15 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
          {eyebrow}
        </span>
        <h2 className="text-3xl font-extrabold leading-[1.05] tracking-tight text-text text-balance sm:text-5xl">{current.title}</h2>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-muted">
          {current.voteAverage != null && current.voteAverage > 0 && (
            <span className="flex items-center gap-1 font-mono font-medium text-accent">
              <Star className="h-3.5 w-3.5" fill="currentColor" />
              {current.voteAverage.toFixed(1)}
            </span>
          )}
          {meta.map((m, i) => (
            <span key={i} className="flex items-center gap-2">
              {(i > 0 || (current.voteAverage ?? 0) > 0) && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-text-subtle" />}
              {m}
            </span>
          ))}
        </div>
        {reasons?.[current.id] && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-accent/85 sm:text-sm">
            <Sparkles className="h-3.5 w-3.5 shrink-0" /> {reasons[current.id]}
          </p>
        )}
        {current.overview && <p className="line-clamp-2 max-w-xl text-sm leading-relaxed text-text-muted sm:line-clamp-3 sm:text-base">{current.overview}</p>}
        <div className="mt-1 flex items-center gap-2">
          <DetailLink
            mediaId={current.id}
            mediaType={current.mediaType}
            className="inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-accent px-4 text-[13px] sm:px-5 sm:text-sm font-semibold text-accent-foreground shadow-lg shadow-accent/20 transition-transform hover:brightness-105 active:scale-[0.97]"
          >
            <Info className="h-4 w-4" /> Detaylar
          </DetailLink>
          <button
            type="button"
            onClick={() => (planned ? removeFromWatchlist(current) : addToWatchlist(current))}
            className={cn(
              'inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[13px] sm:px-5 sm:text-sm font-semibold backdrop-blur-md transition-colors active:scale-[0.97]',
              planned ? 'border-accent/50 bg-accent/20 text-accent' : 'border-white/15 bg-white/10 text-text hover:bg-white/20',
            )}
          >
            <Bookmark className="h-4 w-4" fill={planned ? 'currentColor' : 'none'} />
            {planned ? 'Listende' : 'Listeye ekle'}
          </button>
          <button
            type="button"
            onClick={() => markWatched(current)}
            aria-label="İzledim"
            title="İzledim"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-text backdrop-blur-md transition-colors hover:bg-white/20 active:scale-[0.97]"
          >
            <Check className="h-4 w-4" />
          </button>
          {!entry && (
            <button
              type="button"
              onClick={() => dismiss(current)}
              aria-label="İlgilenmiyorum"
              title="İlgilenmiyorum - bir daha önerme"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 text-text backdrop-blur-md transition-colors hover:bg-white/20 active:scale-[0.97]"
            >
              <EyeOff className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {picks.length > 1 && (
        <div className="absolute right-4 top-4 flex items-center gap-1.5 sm:bottom-8 sm:right-8 sm:top-auto">
          {picks.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-label={`${i + 1}. öne çıkan: ${item.title}`}
              aria-current={i === index}
              onClick={() => setIndex(i)}
              className="group/dot flex h-6 items-center"
            >
              <span
                className={cn(
                  'relative block h-1.5 overflow-hidden rounded-full transition-all duration-300',
                  i === index ? 'w-8 bg-white/25' : 'w-1.5 bg-white/40 group-hover/dot:bg-white/70',
                )}
              >
                {i === index && (
                  <span
                    key={index}
                    className={cn('absolute inset-0 rounded-full bg-accent', !reduced && 'dot-fill')}
                    style={{ ['--dur' as string]: `${ROTATE_MS}ms`, animationPlayState: paused ? 'paused' : 'running' }}
                    onAnimationEnd={() => setIndex((n) => (n + 1) % picks.length)}
                  />
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  )
}
