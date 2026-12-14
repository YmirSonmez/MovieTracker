import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, Compass, Dices, Film, Flame, Layers } from 'lucide-react'
import { activeDays, computeStreaks } from '@/utils/streaks'
import { openPicker } from '@/store/pickerStore'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useProfileStore } from '@/store/profileStore'
import { fetchQuery, queries, useQuery } from '@/services'
import { getNextEpisode, getSeasonCompletion } from '@/utils/progress'
import { toSummary } from '@/utils/media'
import { inferFavoriteGenres, recommendMedia } from '@/utils/recommend'
import { useDismissedIds, useSeenFilter, useSeenIds } from '@/hooks/useSeenFilter'
import { computeQuickStats, type QuickStats } from '@/utils/stats'
import { getLastActivityMap } from '@/utils/activity'
import { genreName } from '@/data/genres'
import { ROUTES } from '@/utils/routes'
import { Badge, Button, ErrorState, RailSkeleton } from '@/components/ui'
import { MediaRail } from '@/components/media/MediaRail'
import { ContinueWatchingCard } from '@/components/media/ContinueWatchingCard'
import { GoalCard } from '@/components/stats/GoalCard'
import { Spotlight } from '@/components/media/Spotlight'
import { WrappedBanner } from '@/components/wrapped/WrappedBanner'
import type { Episode, MediaSummary, TVShowDetail } from '@/types/media'

interface ContinueItem {
  summary: MediaSummary
  nextEpisode: Episode
  percent: number
  lastWatchedAt?: string
}

function useContinueWatching(): ContinueItem[] | null {
  const entries = useLibraryStore((s) => s.entries)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const [details, setDetails] = useState<TVShowDetail[] | null>(null)

  const watchingIds = useMemo(
    () =>
      Object.values(entries)
        .filter((e) => e.mediaType === 'tv' && e.status === 'watching')
        .map((e) => e.mediaId),
    [entries],
  )
  const idsKey = watchingIds.join(',')
  const lastActivity = useMemo(() => getLastActivityMap([], episodeProgress), [episodeProgress])

  // Show details (with every season's episodes) only when the set of shows
  // changes - served from the query cache, so usually instantly. Marking an
  // episode only recomputes the list below; it doesn't refetch anything.
  useEffect(() => {
    let cancelled = false
    if (watchingIds.length === 0) {
      setDetails([])
      return
    }
    Promise.all(watchingIds.map((id) => fetchQuery(queries.showDetail(id)).catch(() => null))).then((all) => {
      if (!cancelled) setDetails(all.filter((d): d is TVShowDetail => Boolean(d)))
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- idsKey is watchingIds' identity by value
  }, [idsKey])

  return useMemo(() => {
    if (!details) return null
    // Until a changed set of shows has loaded, never show one that's no
    // longer being watched.
    const current = new Set(watchingIds)
    const results: ContinueItem[] = []
    for (const detail of details) {
      if (!current.has(detail.id)) continue
      const next = getNextEpisode(detail.seasons, episodeProgress)
      if (!next) continue
      const season = detail.seasons.find((s) => s.seasonNumber === next.seasonNumber)
      const completion = season ? getSeasonCompletion(season, episodeProgress) : { percent: 0 }
      results.push({ summary: toSummary(detail), nextEpisode: next, percent: completion.percent, lastWatchedAt: lastActivity.get(detail.id) })
    }
    // The show you were just watching comes first.
    return results.sort((a, b) => (b.lastWatchedAt ?? '').localeCompare(a.lastWatchedAt ?? ''))
  }, [details, episodeProgress, watchingIds, lastActivity])
}

export function HomePage() {
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const mediaCache = useMediaCacheStore((s) => s.items)
  const profile = useProfileStore((s) => s.profile)

  const filterSeen = useSeenFilter()
  const seenIds = useSeenIds()
  const dismissedIds = useDismissedIds()
  const trendingMovies = useQuery(queries.movieList('trending'))
  const trendingShows = useQuery(queries.tvList('trending'))
  const trending = useMemo(
    () =>
      trendingMovies.data && trendingShows.data
        ? [...filterSeen(trendingMovies.data).slice(0, 10), ...filterSeen(trendingShows.data).slice(0, 6)]
        : null,
    [trendingMovies.data, trendingShows.data, filterSeen],
  )
  const trendingError = Boolean(trendingMovies.error || trendingShows.error)
  const continueWatching = useContinueWatching()

  const recentlyWatched = useMemo(() => {
    const combined = [...getLastActivityMap(watchRecords, episodeProgress).entries()]
      .map(([mediaId, at]) => ({ mediaId, at }))
      .sort((a, b) => b.at.localeCompare(a.at))

    const seen = new Set<string>()
    const result: MediaSummary[] = []
    for (const activity of combined) {
      if (seen.has(activity.mediaId)) continue
      const summary = mediaCache[activity.mediaId]
      if (!summary) continue
      seen.add(activity.mediaId)
      result.push(summary)
      if (result.length >= 12) break
    }
    return result
  }, [watchRecords, episodeProgress, mediaCache])

  const recentlyAdded = useMemo(() => {
    return Object.values(entries)
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt))
      .map((e) => mediaCache[e.mediaId])
      .filter((s): s is MediaSummary => Boolean(s))
      .slice(0, 12)
  }, [entries, mediaCache])

  const watchlist = useMemo(() => {
    return Object.values(entries)
      .filter((e) => e.status === 'planned')
      .sort((a, b) => (a.watchlistOrder ?? 0) - (b.watchlistOrder ?? 0))
      .map((e) => mediaCache[e.mediaId])
      .filter((s): s is MediaSummary => Boolean(s))
      .slice(0, 12)
  }, [entries, mediaCache])

  const favoriteGenreIds = useMemo(() => {
    const watchedSummaries = watchRecords.map((r) => mediaCache[r.mediaId]).filter((s): s is MediaSummary => Boolean(s))
    const ratingMap = Object.fromEntries(Object.entries(ratings).map(([id, r]) => [id, r.value]))
    const inferred = inferFavoriteGenres(watchedSummaries, ratingMap)
    return profile.favoriteGenreIds.length > 0 ? profile.favoriteGenreIds : inferred
  }, [watchRecords, mediaCache, ratings, profile.favoriteGenreIds])

  // A wider pool than "what's trending": well-rated titles in the user's
  // two favorite genres, plus the top-rated lists - all cached queries.
  const genreA = useQuery(favoriteGenreIds[0] ? queries.discover('all', { genreId: favoriteGenreIds[0], minRating: 7, sort: 'popularity' }) : null)
  const genreB = useQuery(favoriteGenreIds[1] ? queries.discover('all', { genreId: favoriteGenreIds[1], minRating: 7, sort: 'popularity' }) : null)
  const topMovies = useQuery(queries.movieList('topRated'))
  const topShows = useQuery(queries.tvList('topRated'))

  const recommended = useMemo(() => {
    if (!trendingMovies.data && !trendingShows.data) return []
    // Never recommend anything already in the library (watched, watching,
    // on the watchlist or a favorite).
    const excludeIds = new Set([...Object.keys(entries), ...seenIds, ...dismissedIds])
    const pool = new Map<string, MediaSummary>()
    const sources = [
      Object.values(mediaCache),
      trendingMovies.data,
      trendingShows.data,
      genreA.data,
      genreB.data,
      topMovies.data,
      topShows.data,
    ]
    for (const list of sources) for (const item of list ?? []) pool.set(item.id, item)
    return recommendMedia({ pool: [...pool.values()], excludeIds, favoriteGenreIds, limit: 16 })
  }, [trendingMovies.data, trendingShows.data, genreA.data, genreB.data, topMovies.data, topShows.data, mediaCache, entries, seenIds, dismissedIds, favoriteGenreIds])

  const stats = useMemo(
    () => computeQuickStats({ entries, watchRecords, episodeProgress, ratings }),
    [entries, watchRecords, episodeProgress, ratings],
  )

  const hasAnyLibraryActivity = Object.keys(entries).length > 0

  if (!hasAnyLibraryActivity && continueWatching?.length === 0) {
    return (
      <div className="flex flex-col gap-10 py-4 sm:py-6">
        <div className="flex flex-col items-center gap-6 px-4 pb-4 pt-12 text-center">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-accent/12 text-accent ring-1 ring-accent/25">
            <span aria-hidden="true" className="absolute inset-0 -z-10 rounded-full bg-accent/30 blur-2xl" />
            <Film className="h-8 w-8" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-extrabold tracking-tight text-text text-balance">Film yolculuğun burada başlıyor</h1>
            <p className="mx-auto max-w-md text-text-muted">
              Henüz izlediğin ya da takip ettiğin bir şey yok. Keşfet&apos;ten bir şeyler bul, işaretlemeye başla; kişisel panelin
              burada oluşacak.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to={ROUTES.swipe}>
                <Layers className="h-4 w-4" /> Hızlı Tara ile başla
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={ROUTES.discover}>
                <Compass className="h-4 w-4" /> Keşfet
              </Link>
            </Button>
          </div>
        </div>
        {trending && <Spotlight items={trending} eyebrow="Bu hafta popüler" />}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-10 py-4 sm:py-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="flex items-center gap-2 text-sm font-medium text-text-subtle">
            {greeting()}
            <StreakPill />
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            {profile.avatarEmoji} {profile.displayName}
          </h1>
          <QuickStatsLine stats={stats} />
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={ROUTES.calendar}>
              <CalendarDays className="h-4 w-4" /> Takvim
            </Link>
          </Button>
          <Button size="sm" onClick={openPicker}>
            <Dices className="h-4 w-4" /> Ne izlesem?
          </Button>
        </div>
      </header>

      <WrappedBanner />

      {recommended.length > 0 && <Spotlight items={recommended} eyebrow="Senin için seçtik" />}

      {continueWatching && continueWatching.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Devam Et</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {continueWatching.map((item) => (
              <ContinueWatchingCard key={item.summary.id} summary={item.summary} nextEpisode={item.nextEpisode} percent={item.percent} lastWatchedAt={item.lastWatchedAt} />
            ))}
          </div>
        </section>
      )}

      <GoalCard />

      <MediaRail
        title="Son İzlenenler"
        seeAllPath={ROUTES.library}
        items={recentlyWatched}
        emptyState={<EmptyRail text="Henüz bir şey izlemedin." />}
      />

      <MediaRail
        title="İzleme Listen"
        seeAllPath={ROUTES.watchlist}
        items={watchlist}
        emptyState={<EmptyRail text="İzleme listen boş." linkPath={ROUTES.discover} linkLabel="Keşfetmeye başla" />}
      />

      <MediaRail title="Son Eklenenler" seeAllPath={ROUTES.library} items={recentlyAdded} emptyState={<EmptyRail text="Kitaplığın henüz boş." />} />

      {favoriteGenreIds.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Favori Türlerin</h2>
          <div className="flex flex-wrap gap-2">
            {favoriteGenreIds.slice(0, 6).map((id) => (
              <Badge key={id} variant="accent">
                {genreName(id)}
              </Badge>
            ))}
          </div>
        </section>
      )}

      <MediaRail
        title="Senin İçin Önerilenler"
        items={recommended.length > 10 ? recommended.slice(5) : recommended}
        emptyState={<EmptyRail text="Öneri üretmek için birkaç şey izlemen yeterli." />}
      />

      {trendingError ? (
        <ErrorState
          title="Popüler içerikler yüklenemedi"
          description="Bağlantında bir sorun olabilir. Kaydedilmiş kitaplığın güvende."
          onRetry={() => {
            trendingMovies.refetch()
            trendingShows.refetch()
          }}
        />
      ) : trending === null ? (
        <RailSkeleton />
      ) : (
        <MediaRail title="Bu Hafta Popüler" seeAllPath={ROUTES.discover} items={trending} emptyState={<EmptyRail text="Şu an popüler içerik yok." />} />
      )}
    </div>
  )
}

/** The library's totals as one quiet line under the greeting - there when
 * you look for it, out of the way when you don't. */
function QuickStatsLine({ stats }: { stats: QuickStats }) {
  const parts = [
    `${stats.moviesWatched.toLocaleString('tr-TR')} film`,
    `${stats.episodesWatched.toLocaleString('tr-TR')} bölüm`,
    `${Math.round(stats.totalWatchMinutes / 60).toLocaleString('tr-TR')} saat`,
    stats.averageRating ? `ort. ${stats.averageRating.toLocaleString('tr-TR', { maximumFractionDigits: 1 })}` : null,
  ].filter((p): p is string => Boolean(p))
  if (stats.moviesWatched + stats.episodesWatched === 0) return null
  return (
    <Link
      to={ROUTES.statistics}
      title="İstatistiklere git"
      className="mt-0.5 w-fit text-xs text-text-subtle/80 transition-colors hover:text-text-muted"
    >
      {parts.map((p, i) => (
        <span key={p}>
          {i > 0 && <span className="mx-1.5 opacity-50">·</span>}
          {p}
        </span>
      ))}
    </Link>
  )
}

/** "🔥 3 gün" while a daily watching streak is alive (today or yesterday). */
function StreakPill() {
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const current = useMemo(() => computeStreaks(activeDays(watchRecords, episodeProgress)).current, [watchRecords, episodeProgress])
  if (current < 2) return null
  return (
    <Link
      to={ROUTES.statistics}
      title="Üst üste izleme serin"
      className="flex items-center gap-1 rounded-full bg-orange-500/15 px-2 py-0.5 text-xs font-semibold text-orange-400 transition-colors hover:bg-orange-500/25"
    >
      <Flame className="h-3.5 w-3.5" fill="currentColor" /> {current} gün seri
    </Link>
  )
}

function greeting(): string {
  const hour = new Date().getHours()
  if (hour < 6) return 'İyi geceler'
  if (hour < 12) return 'Günaydın'
  if (hour < 18) return 'İyi günler'
  return 'İyi akşamlar'
}

function EmptyRail({ text, linkPath, linkLabel }: { text: string; linkPath?: string; linkLabel?: string }) {
  return (
    <div className="rounded-md border border-dashed border-border bg-surface/40 px-4 py-8 text-center text-sm text-text-subtle">
      {text}
      {linkPath && linkLabel && (
        <Link to={linkPath} className="ml-1 font-medium text-accent hover:underline">
          {linkLabel}
        </Link>
      )}
    </div>
  )
}
