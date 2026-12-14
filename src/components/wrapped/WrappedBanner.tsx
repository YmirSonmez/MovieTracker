import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Play, X } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { wrappedSeasonYear } from '@/utils/wrapped'
import { ROUTES } from '@/utils/routes'
import type { MediaSummary } from '@/types/media'

const dismissKey = (year: number) => `wrapped-banner-dismissed-${year}`

/** Home-page invitation to the year-end story: December through mid
 * January, once there's something from that year to tell. Dismissable. */
export function WrappedBanner() {
  const year = wrappedSeasonYear()
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const mediaCache = useMediaCacheStore((s) => s.items)
  const [dismissed, setDismissed] = useState(() => year === null || localStorage.getItem(dismissKey(year)) === '1')

  const posters = useMemo(() => {
    if (year === null) return []
    const counts = new Map<string, number>()
    const add = (id: string, iso: string | null) => {
      if (iso && new Date(iso).getFullYear() === year) counts.set(id, (counts.get(id) ?? 0) + 1)
    }
    for (const r of watchRecords) add(r.mediaId, r.watchedAt)
    for (const p of episodeProgress) if (p.watched) add(p.showId, p.watchedAt)
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => mediaCache[id])
      .filter((s): s is MediaSummary => Boolean(s?.posterPath))
      .slice(0, 3)
  }, [year, watchRecords, episodeProgress, mediaCache])

  if (year === null || dismissed || posters.length === 0) return null

  return (
    <section className="relative isolate overflow-hidden rounded-lg border border-accent/25 bg-surface">
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-accent/25 via-surface/60 to-[color-mix(in_srgb,var(--chart-series-2)_25%,transparent)]" />
      <div aria-hidden="true" className="wr-glow absolute -left-10 -top-16 -z-10 h-48 w-48 rounded-full bg-accent/30 blur-3xl" />
      <Link to={ROUTES.wrapped(year)} className="flex items-center gap-4 p-4 pr-12 sm:p-5 sm:pr-14">
        <div className="relative h-24 w-[5.5rem] shrink-0 sm:h-28 sm:w-28" aria-hidden="true">
          {posters.map((s, i) => (
            <img
              key={s.id}
              src={s.posterPath!}
              alt=""
              className="absolute bottom-0 aspect-[2/3] w-14 rounded-sm object-cover shadow-xl shadow-black/50 ring-1 ring-white/10 sm:w-16"
              style={{ left: `${i * 16}px`, transform: `rotate(${(i - 1) * 8}deg)`, zIndex: i === 1 ? 3 : 1 }}
            />
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-accent">Yeni · {year} özetin hazır</p>
          <h2 className="mt-1 text-lg font-extrabold tracking-tight text-text sm:text-xl">Yılın, bir hikâye olarak</h2>
          <p className="mt-0.5 line-clamp-2 text-sm text-text-muted">Saatlerin, favori türün, bir solukta bitirdiğin dizi ve izleyici tipin.</p>
          <span className="mt-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3.5 text-sm font-semibold text-accent-foreground">
            <Play className="h-3.5 w-3.5" fill="currentColor" /> İzle
          </span>
        </div>
      </Link>
      <button
        type="button"
        aria-label="Gizle"
        onClick={() => {
          localStorage.setItem(dismissKey(year), '1')
          setDismissed(true)
        }}
        className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-text-subtle hover:bg-surface-2 hover:text-text"
      >
        <X className="h-4 w-4" />
      </button>
    </section>
  )
}
