import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Dna } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { readRateSkipped, unratedTitles } from '@/utils/unrated'
import { ROUTES } from '@/utils/routes'
import { useTasteProfile } from '@/hooks/useRecommendations'
import { genreName } from '@/data/genres'
import { Card } from '@/components/ui'
import { DetailLink } from '@/components/media/DetailLink'
import type { TasteProfile } from '@/utils/tasteProfile'
import { cn } from '@/utils/cn'

const lower = (s: string) => s.toLocaleLowerCase('tr-TR')

function strengthWord(v: number): string {
  const a = Math.abs(v)
  if (v > 0) return a > 0.66 ? 'güçlü eğilim' : a > 0.33 ? 'belirgin eğilim' : 'hafif eğilim'
  return a > 0.5 ? 'genelde uzak duruyorsun' : 'pek tutmuyor'
}

const DECADE_SUFFIX: Record<number, string> = { 0: 'lerin', 10: 'ların', 20: 'lerin', 30: 'ların', 40: 'ların', 50: 'lerin', 60: 'ların', 70: 'lerin', 80: 'lerin', 90: 'ların' }

/** One sentence that sums the profile up: favorite genres, era, and
 * whether you're a film or a series person. */
function personaLine(profile: TasteProfile, top: number[]): string {
  const genres = top.slice(0, 2).map((g) => lower(genreName(g)))
  const genrePart = genres.length > 0 ? `${genres.join(' ve ')} seven` : null
  const decade = profile.yearMean ? Math.floor(profile.yearMean / 10) * 10 : null
  const decadePart = decade ? `${decade}'${DECADE_SUFFIX[decade % 100]} yapımlarına yakın` : null
  const kind = profile.tvShare < 0.35 ? 'bir film insanısın' : profile.tvShare > 0.65 ? 'bir dizi tutkunusun' : 'film ile diziyi dengeleyen bir izleyicisin'
  const lead = [genrePart, decadePart].filter(Boolean).join(', ')
  const sentence = lead ? `${lead} ${kind}.` : `${kind}.`
  return sentence.charAt(0).toLocaleUpperCase('tr-TR') + sentence.slice(1)
}

/**
 * "Sinema DNA'n": the taste profile the recommender works from, made
 * visible. A diverging bar per genre (warm right = drawn to it, cool left
 * = steer clear), the titles that shaped it most, and a one-line persona.
 */
export function TasteDNA() {
  const profile = useTasteProfile()
  const [hover, setHover] = useState<number | null>(null)
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const cache = useMediaCacheStore((s) => s.items)
  const unrated = useMemo(
    () => unratedTitles(entries, watchRecords, episodeProgress, ratings, cache, readRateSkipped()).length,
    [entries, watchRecords, episodeProgress, ratings, cache],
  )

  const genres = useMemo(() => {
    const entries = [...profile.genres.entries()].filter(([, w]) => Math.abs(w) > 1e-3)
    const max = Math.max(1e-6, ...entries.map(([, w]) => Math.abs(w)))
    const positive = entries.filter(([, w]) => w > 0).sort((a, b) => b[1] - a[1]).slice(0, 7)
    const negative = entries.filter(([, w]) => w < 0).sort((a, b) => a[1] - b[1]).slice(0, 3).reverse()
    return [...positive, ...negative].map(([id, w]) => ({ id, value: w / max }))
  }, [profile])

  const shapers = useMemo(
    () =>
      [...profile.signals]
        .filter((s) => s.affinity > 0 && s.summary.posterPath)
        .sort((a, b) => b.affinity * b.recency - a.affinity * a.recency)
        .slice(0, 6),
    [profile],
  )

  if (profile.signals.length < 4 || genres.length === 0) return null
  const topIds = genres.filter((g) => g.value > 0).map((g) => g.id)
  const hasNegative = genres.some((g) => g.value < 0)

  return (
    <Card className="flex flex-col gap-5 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-text">
            <Dna className="h-4 w-4 text-accent" /> Sinema DNA&apos;n
          </h2>
          <p className="mt-1 max-w-xl text-lg font-bold leading-snug tracking-tight text-text text-balance">{personaLine(profile, topIds)}</p>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <p className="text-[11px] text-text-subtle">Tüm zamanlar · puanların ve izlediklerinden</p>
          {unrated > 0 && (
            <Link to={ROUTES.rate} className="group flex items-center gap-1 text-xs font-medium text-accent hover:underline">
              {unrated} izlediğin yapım puansız · Hızlı Puanla
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div>
          {/* Legend: color and direction both carry the sign. */}
          <div className="mb-3 flex items-center gap-4 text-[11px] text-text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--chart-series-1)]" /> Seviyorsun
            </span>
            {hasNegative && (
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--chart-series-2)]" /> Pek tutmuyor
              </span>
            )}
          </div>
          <ul className="flex flex-col gap-1" aria-label="Tür eğilimleri">
            {genres.map((g, i) => {
              const pct = Math.round(Math.abs(g.value) * 100)
              return (
                <li
                  key={g.id}
                  onPointerEnter={() => setHover(i)}
                  onPointerLeave={() => setHover(null)}
                  aria-label={`${genreName(g.id)}: ${strengthWord(g.value)}`}
                  className={cn(
                    'grid items-center gap-x-2 rounded-sm py-1',
                    hasNegative
                      ? 'grid-cols-[6.5rem_minmax(0,1fr)_minmax(0,2fr)] sm:grid-cols-[8rem_minmax(0,1fr)_minmax(0,2fr)]'
                      : 'grid-cols-[6.5rem_0_minmax(0,1fr)] sm:grid-cols-[8rem_0_minmax(0,1fr)]',
                  )}
                >
                  <span className={`truncate text-xs ${hover === i ? 'text-text' : 'text-text-muted'}`}>{genreName(g.id)}</span>
                  {/* Left arm: dislikes grow leftward from the shared baseline. */}
                  <span className="flex h-2.5 justify-end border-r border-text-subtle/40">
                    {g.value < 0 && (
                      <span
                        className="dna-bar h-full origin-right rounded-l-[4px] bg-[var(--chart-series-2)]"
                        style={{ width: `${pct}%`, animationDelay: `${i * 50}ms` }}
                      />
                    )}
                  </span>
                  <span className="flex h-2.5 items-center">
                    {g.value > 0 && (
                      <span
                        className="dna-bar h-full shrink-0 origin-left rounded-r-[4px] bg-[var(--chart-series-1)]"
                        style={{ width: `${pct * 0.8}%`, animationDelay: `${i * 50}ms` }}
                      />
                    )}
                    {/* Hover detail sits right at the bar's end - no overlay to cover the row above. */}
                    <span
                      className={cn(
                        'ml-2 whitespace-nowrap text-[11px] text-text-muted transition-opacity',
                        hover === i ? 'opacity-100' : 'opacity-0',
                      )}
                    >
                      {strengthWord(g.value)}
                    </span>
                  </span>
                </li>
              )
            })}
          </ul>
        </div>

        {shapers.length > 0 && (
          <div>
            <p className="mb-2 text-[11px] font-medium text-text-subtle">Zevkini en çok bunlar şekillendirdi</p>
            <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-3">
              {shapers.map((s) => (
                <DetailLink
                  key={s.summary.id}
                  mediaId={s.summary.id}
                  mediaType={s.summary.mediaType}
                  title={s.summary.title}
                  className="block aspect-2/3 overflow-hidden rounded-sm bg-surface-2 ring-1 ring-white/5 transition-transform hover:scale-[1.04]"
                >
                  <img src={s.summary.posterPath!.replace('/t/p/w500/', '/t/p/w185/')} alt={s.summary.title} loading="lazy" className="h-full w-full object-cover" />
                </DetailLink>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  )
}
