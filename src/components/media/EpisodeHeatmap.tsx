import { useMemo, useState } from 'react'
import { Grid3x3 } from 'lucide-react'
import type { Episode, Season } from '@/types/media'
import { useLibraryStore } from '@/store/libraryStore'
import { episodeProgressId } from '@/utils/id'
import { cn } from '@/utils/cn'

/** Absolute steps (not relative to this show) so maps compare across
 * shows; one hue, getting stronger - a sequential scale. */
const STEPS = [
  { min: 0, mix: 14, label: '<6.5' },
  { min: 6.5, mix: 28, label: '6.5' },
  { min: 7.2, mix: 44, label: '7.2' },
  { min: 7.8, mix: 60, label: '7.8' },
  { min: 8.4, mix: 78, label: '8.4' },
  { min: 9, mix: 100, label: '9+' },
]

const stepFor = (v: number) => [...STEPS].reverse().find((s) => v >= s.min)!
const fill = (mix: number) => `color-mix(in srgb, var(--chart-series-1) ${mix}%, var(--color-surface-2))`

/** Too few votes and a 10.0 means nothing. */
const isScored = (e: Episode) => e.voteAverage !== undefined && (e.voteCount ?? 0) >= 3

const votes = (n?: number) => (n === undefined ? '' : n >= 1000 ? ` · ${(n / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} bin oy` : ` · ${n} oy`)

/**
 * "Bölüm Haritası": every episode of every season as one cell, colored by
 * its TMDB score - the peaks and the slumps of a show at a glance, with a
 * dot on the ones you've seen. Hover (or focus) for details, click to jump
 * to the episode. Only drawn when enough episodes have real scores.
 */
export function EpisodeHeatmap({ seasons, onPick }: { seasons: Season[]; onPick: (episode: Episode) => void }) {
  const progress = useLibraryStore((s) => s.episodeProgress)
  const [hover, setHover] = useState<Episode | null>(null)

  const rows = useMemo(
    () => seasons.filter((s) => s.seasonNumber > 0 && s.episodes.length > 0).sort((a, b) => a.seasonNumber - b.seasonNumber),
    [seasons],
  )
  const watched = useMemo(() => new Set(progress.filter((p) => p.watched).map((p) => p.id)), [progress])
  const { total, scoredCount, best, worst } = useMemo(() => {
    const all = rows.flatMap((s) => s.episodes)
    const scored = all.filter(isScored).sort((a, b) => b.voteAverage! - a.voteAverage!)
    return { total: all.length, scoredCount: scored.length, best: scored[0] ?? null, worst: scored[scored.length - 1] ?? null }
  }, [rows])

  if (total < 6 || scoredCount < total * 0.6) return null
  const shown = hover ?? best

  return (
    <section className="flex flex-col gap-3" aria-label="Bölüm haritası">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-text sm:text-xl">
          <Grid3x3 className="h-4 w-4 text-accent" /> Bölüm Haritası
        </h2>
        {/* Legend: the scale, low to high. */}
        <div className="flex items-center gap-1 text-[10px] text-text-subtle" aria-hidden="true">
          <span className="mr-1">TMDB puanı</span>
          {STEPS.map((s) => (
            <span key={s.min} className="flex flex-col items-center gap-0.5">
              <span className="h-2.5 w-5 rounded-[3px]" style={{ background: fill(s.mix) }} />
              {s.label}
            </span>
          ))}
        </div>
      </div>

      <p className="min-h-[1.25rem] text-xs text-text-muted" aria-live="polite">
        {shown && (
          <>
            {!hover && <span className="text-accent">En iyisi: </span>}
            <span className="font-mono text-text-subtle">
              S{shown.seasonNumber} B{shown.episodeNumber}
            </span>{' '}
            <span className="font-medium text-text">{shown.name}</span>
            {isScored(shown) ? (
              <>
                {' · '}
                <span className="font-mono text-text">{shown.voteAverage!.toFixed(1)}</span>
                {votes(shown.voteCount)}
              </>
            ) : (
              ' · henüz puan yok'
            )}
            {watched.has(episodeProgressId(shown.showId, shown.seasonNumber, shown.episodeNumber)) && ' · izledin'}
          </>
        )}
      </p>

      <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0" onPointerLeave={() => setHover(null)}>
        <div className="flex w-max flex-col gap-[3px]">
          {rows.map((season) => (
            <div key={season.id} className="flex items-center gap-[3px]">
              <span className="w-8 shrink-0 font-mono text-[10px] text-text-subtle">S{season.seasonNumber}</span>
              {[...season.episodes]
                .sort((a, b) => a.episodeNumber - b.episodeNumber)
                .map((e) => {
                  const seen = watched.has(episodeProgressId(e.showId, e.seasonNumber, e.episodeNumber))
                  const scoredCell = isScored(e)
                  const extreme = e.id === best?.id ? 'best' : e.id === worst?.id ? 'worst' : null
                  return (
                    <button
                      key={e.id}
                      type="button"
                      onPointerEnter={() => setHover(e)}
                      onFocus={() => setHover(e)}
                      onClick={() => onPick(e)}
                      aria-label={`Sezon ${e.seasonNumber} bölüm ${e.episodeNumber}: ${e.name}${scoredCell ? `, puan ${e.voteAverage!.toFixed(1)}` : ''}${seen ? ', izlendi' : ''}`}
                      className={cn(
                        'relative flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] font-mono text-[9px] font-semibold transition-transform hover:z-10 hover:scale-125 focus-visible:z-10 focus-visible:scale-125',
                        !scoredCell && 'border border-dashed border-border',
                        hover?.id === e.id && 'ring-2 ring-text/70',
                      )}
                      style={scoredCell ? { background: fill(stepFor(e.voteAverage!).mix) } : undefined}
                    >
                      {/* Only the extremes carry a number; color does the rest. */}
                      {extreme && scoredCell && (
                        <span className={stepFor(e.voteAverage!).mix >= 60 ? 'text-accent-foreground' : 'text-text'}>{e.voteAverage!.toFixed(1)}</span>
                      )}
                      {seen && <span className="absolute bottom-0.5 right-0.5 h-1 w-1 rounded-full bg-text/80" />}
                    </button>
                  )
                })}
            </div>
          ))}
        </div>
      </div>
      <p className="text-[11px] text-text-subtle">Köşesinde nokta olanları izledin; kesik çizgili kareler henüz puanlanmamış. Bir kareye dokun, o bölüme git.</p>
    </section>
  )
}
