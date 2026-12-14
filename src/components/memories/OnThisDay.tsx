import { useMemo } from 'react'
import { History, Star } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { DetailLink } from '@/components/media/DetailLink'
import type { MediaSummary } from '@/types/media'

interface Memory {
  summary: MediaSummary
  yearsAgo: number
  /** "S3 · B5" for a show, when it was an episode. */
  episode?: string
  rating?: number
}

const sameDay = (d: Date, ref: Date) => d.getDate() === ref.getDate() && d.getMonth() === ref.getMonth()

/**
 * "Bugün geçmişte": what you watched on this calendar day in earlier
 * years - at most one memory a year, the one you rated highest. Renders
 * nothing on days without one, which is most days: that's what makes it a
 * small surprise when it does show up.
 */
export function OnThisDay() {
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const cache = useMediaCacheStore((s) => s.items)
  const ratings = useRatingsStore((s) => s.ratings)

  const memories = useMemo(() => {
    const today = new Date()
    const byYear = new Map<number, Memory>()
    const consider = (mediaId: string, at: string | null, episode?: string) => {
      if (!at) return
      const d = new Date(at)
      const yearsAgo = today.getFullYear() - d.getFullYear()
      if (yearsAgo < 1 || !sameDay(d, today)) return
      const summary = cache[mediaId]
      if (!summary) return
      const rating = ratings[mediaId]?.value
      const current = byYear.get(yearsAgo)
      // A movie beats an episode; a higher rating beats a lower one.
      const rank = (m: { rating?: number; episode?: string }) => (m.rating ?? 2.5) + (m.episode ? 0 : 1)
      if (!current || rank({ rating, episode }) > rank(current)) byYear.set(yearsAgo, { summary, yearsAgo, episode, rating })
    }
    for (const r of watchRecords) consider(r.mediaId, r.watchedAt)
    for (const p of episodeProgress) if (p.watched) consider(p.showId, p.watchedAt, `S${p.seasonNumber} · B${p.episodeNumber}`)
    return [...byYear.values()].sort((a, b) => a.yearsAgo - b.yearsAgo).slice(0, 3)
  }, [watchRecords, episodeProgress, cache, ratings])

  if (memories.length === 0) return null

  return (
    <section className="flex flex-col gap-2.5" aria-label="Bugün geçmişte">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-text-subtle">
        <History className="h-3.5 w-3.5" /> Bugün geçmişte
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {memories.map((m) => (
          <DetailLink
            key={m.yearsAgo}
            mediaId={m.summary.id}
            mediaType={m.summary.mediaType}
            className="group relative isolate flex items-center gap-3 overflow-hidden rounded-lg border border-border/70 p-2.5 transition-colors hover:border-text-subtle/40"
          >
            {m.summary.backdropPath && (
              <img
                src={m.summary.backdropPath}
                alt=""
                aria-hidden="true"
                loading="lazy"
                className="absolute inset-0 -z-10 h-full w-full object-cover opacity-25 grayscale-[0.6] sepia-[0.35] transition-[opacity,filter] duration-500 group-hover:opacity-40 group-hover:grayscale-0 group-hover:sepia-0"
              />
            )}
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-surface via-surface/85 to-surface/40" />
            <div className="w-11 shrink-0 overflow-hidden rounded-sm shadow-lg shadow-black/30 ring-1 ring-white/10">
              <div className="aspect-2/3 w-full bg-surface-2">
                {m.summary.posterPath && <img src={m.summary.posterPath} alt="" loading="lazy" className="h-full w-full object-cover" />}
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-medium text-accent/90">{m.yearsAgo === 1 ? 'Bir yıl önce bugün' : `${m.yearsAgo} yıl önce bugün`}</p>
              <p className="truncate text-sm font-semibold text-text">{m.summary.title}</p>
              <p className="flex items-center gap-1 text-xs text-text-subtle">
                {m.episode ?? (m.summary.mediaType === 'tv' ? 'Dizi' : 'Film')}
                {m.rating !== undefined && (
                  <>
                    <span aria-hidden="true">·</span>
                    <Star className="h-3 w-3 text-accent" fill="currentColor" />
                    <span className="font-mono">{m.rating}</span>
                  </>
                )}
              </p>
            </div>
          </DetailLink>
        ))}
      </div>
    </section>
  )
}
