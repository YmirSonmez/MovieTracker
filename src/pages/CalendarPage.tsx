import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarDays, CalendarClock, Check, Clapperboard, Inbox, Tv } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { fetchQuery, queries } from '@/services'
import { episodeProgressId } from '@/utils/id'
import { toSummary } from '@/utils/media'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { Button, Card, EmptyState, RailSkeleton } from '@/components/ui'
import { DetailLink } from '@/components/media/DetailLink'
import type { Episode, MediaSummary, MovieDetail, TVShowDetail } from '@/types/media'

/** How far ahead the calendar looks. */
const HORIZON_DAYS = 120
/** At most this many watchlist movies get their detail fetched for dates. */
const MAX_MOVIES = 40

interface CalendarItem {
  key: string
  date: string // YYYY-MM-DD
  summary: MediaSummary
  episode?: Episode
}

interface Backlog {
  summary: MediaSummary
  episodes: Episode[]
}

function dayKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseDay(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function daysBetween(from: string, to: string): number {
  return Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000)
}

const weekdayFmt = new Intl.DateTimeFormat('tr-TR', { weekday: 'long' })
const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long' })

function dayLabel(key: string, today: string): { title: string; sub: string } {
  const diff = daysBetween(today, key)
  const date = parseDay(key)
  const title = diff === 0 ? 'Bugün' : diff === 1 ? 'Yarın' : weekdayFmt.format(date).replace(/^./, (c) => c.toLocaleUpperCase('tr'))
  const sub = diff <= 1 ? `${weekdayFmt.format(date)}, ${dateFmt.format(date)}` : `${dateFmt.format(date)} · ${diff} gün sonra`
  return { title, sub }
}

function episodeCode(e: Episode): string {
  return `S${e.seasonNumber} E${String(e.episodeNumber).padStart(2, '0')}`
}

/** Details for a set of titles, from the query cache (instant when seen). */
function useDetails<T>(ids: string[], load: (id: string) => Promise<T | null>): T[] | null {
  const [details, setDetails] = useState<T[] | null>(null)
  const key = ids.join(',')
  useEffect(() => {
    let cancelled = false
    if (ids.length === 0) {
      setDetails([])
      return
    }
    Promise.all(ids.map((id) => load(id).catch(() => null))).then((all) => {
      if (!cancelled) setDetails(all.filter((d): d is Awaited<T> & T => Boolean(d)))
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key is ids by value
  }, [key])
  return details
}

export function CalendarPage() {
  const entries = useLibraryStore((s) => s.entries)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const today = dayKey(new Date())
  const horizon = dayKey(new Date(Date.now() + HORIZON_DAYS * 86_400_000))

  // Shows followed in any way except dropped - a finished show can still
  // come back with a new season.
  const showIds = useMemo(() => {
    const ids = new Set<string>()
    for (const e of Object.values(entries)) if (e.mediaType === 'tv' && e.status !== 'dropped') ids.add(e.mediaId)
    for (const p of episodeProgress) if (p.watched && entries[p.showId]?.status !== 'dropped') ids.add(p.showId)
    return [...ids].sort()
  }, [entries, episodeProgress])
  const movieIds = useMemo(
    () =>
      Object.values(entries)
        .filter((e) => e.mediaType === 'movie' && (e.status === 'planned' || (e.isFavorite && e.status !== 'completed')))
        .map((e) => e.mediaId)
        .sort()
        .slice(0, MAX_MOVIES),
    [entries],
  )

  const shows = useDetails<TVShowDetail>(showIds, (id) => fetchQuery(queries.showDetail(id)))
  const movies = useDetails<MovieDetail>(movieIds, (id) => fetchQuery(queries.movieDetail(id)))

  const watched = useMemo(() => new Set(episodeProgress.filter((p) => p.watched).map((p) => p.id)), [episodeProgress])

  const { upcoming, backlog } = useMemo(() => {
    const upcoming: CalendarItem[] = []
    const backlog: Backlog[] = []
    for (const show of shows ?? []) {
      const summary = toSummary(show)
      const missed: Episode[] = []
      const started = show.seasons.some((s) => s.episodes.some((e) => watched.has(episodeProgressId(show.id, e.seasonNumber, e.episodeNumber))))
      // An undated episode of a show that has finished airing has aired.
      const finished = show.status === 'ended' || show.status === 'canceled'
      for (const season of show.seasons) {
        for (const ep of season.episodes) {
          const isWatched = watched.has(episodeProgressId(show.id, ep.seasonNumber, ep.episodeNumber))
          if (ep.airDate && ep.airDate >= today) {
            if (ep.airDate <= horizon) upcoming.push({ key: ep.id, date: ep.airDate, summary, episode: ep })
          } else if ((ep.airDate || finished) && started && !isWatched) {
            missed.push(ep)
          }
        }
      }
      if (missed.length > 0) backlog.push({ summary, episodes: missed })
    }
    for (const movie of movies ?? []) {
      if (movie.releaseDate && movie.releaseDate >= today && movie.releaseDate <= horizon) {
        upcoming.push({ key: movie.id, date: movie.releaseDate, summary: toSummary(movie) })
      }
    }
    upcoming.sort((a, b) => a.date.localeCompare(b.date) || a.summary.title.localeCompare(b.summary.title, 'tr'))
    backlog.sort((a, b) => b.episodes.length - a.episodes.length)
    return { upcoming, backlog }
  }, [shows, movies, watched, today, horizon])

  const byDay = useMemo(() => {
    const map = new Map<string, CalendarItem[]>()
    for (const item of upcoming) map.set(item.date, [...(map.get(item.date) ?? []), item])
    return [...map.entries()]
  }, [upcoming])

  const loading = shows === null || movies === null
  const nothingTracked = showIds.length === 0 && movieIds.length === 0
  const thisWeek = upcoming.filter((u) => daysBetween(today, u.date) < 7).length

  return (
    <div className="flex flex-col gap-8 py-4 sm:py-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">Takvim</h1>
        <p className="text-sm text-text-muted">Takip ettiğin dizilerin yeni bölümleri ve listendeki filmlerin çıkış tarihleri.</p>
      </header>

      {nothingTracked ? (
        <EmptyState
          icon={CalendarDays}
          title="Takvimin boş"
          description="Bir diziyi izlemeye başladığında ya da izleme listene yakında çıkacak bir film eklediğinde tarihler burada belirir."
          action={
            <Button asChild>
              <Link to={ROUTES.discover}>Keşfet</Link>
            </Button>
          }
        />
      ) : loading ? (
        <RailSkeleton />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Summary icon={CalendarClock} label="Bu hafta" value={thisWeek} />
            <Summary icon={CalendarDays} label={`${HORIZON_DAYS} gün içinde`} value={upcoming.length} />
            <Summary icon={Inbox} label="Biriken bölüm" value={backlog.reduce((n, b) => n + b.episodes.length, 0)} />
          </div>

          {backlog.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Biriken bölümler</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {backlog.map(({ summary, episodes }) => (
                  <BacklogCard key={summary.id} summary={summary} episodes={episodes} />
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Yaklaşanlar</h2>
            {byDay.length === 0 ? (
              <p className="rounded-md border border-dashed border-border bg-surface/40 px-4 py-8 text-center text-sm text-text-subtle">
                Önümüzdeki {HORIZON_DAYS} günde takip ettiklerinden yeni bir şey görünmüyor.
              </p>
            ) : (
              <ol className="relative flex flex-col gap-6 border-l border-border pl-5 sm:pl-7">
                {byDay.map(([day, items]) => {
                  const label = dayLabel(day, today)
                  const isToday = day === today
                  return (
                    <li key={day} className="relative flex flex-col gap-2">
                      <span
                        aria-hidden="true"
                        className={cn(
                          'absolute -left-[26px] top-1.5 h-3 w-3 rounded-full border-2 border-bg sm:-left-[34px]',
                          isToday ? 'bg-accent shadow-[0_0_0_4px] shadow-accent/20' : 'bg-text-subtle',
                        )}
                      />
                      <div className="flex items-baseline gap-2">
                        <h3 className={cn('text-base font-bold', isToday ? 'text-accent' : 'text-text')}>{label.title}</h3>
                        <span className="text-xs text-text-subtle">{label.sub}</span>
                      </div>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {items.map((item) => (
                          <UpcomingRow key={item.key} item={item} />
                        ))}
                      </div>
                    </li>
                  )
                })}
              </ol>
            )}
          </section>
        </>
      )}
    </div>
  )
}

function Summary({ icon: Icon, label, value }: { icon: typeof CalendarDays; label: string; value: number }) {
  return (
    <Card className="flex flex-col gap-1 p-3 sm:p-4">
      <Icon className="h-4 w-4 text-accent" />
      <span className="font-mono text-xl font-semibold text-text sm:text-2xl">{value}</span>
      <span className="text-[11px] font-medium text-text-subtle sm:text-xs">{label}</span>
    </Card>
  )
}

function UpcomingRow({ item }: { item: CalendarItem }) {
  const { summary, episode } = item
  return (
    <DetailLink
      mediaId={summary.id}
      mediaType={summary.mediaType}
      className="group flex items-center gap-3 rounded-md border border-border bg-surface p-2.5 transition-colors hover:border-text-subtle/40"
    >
      <span className="h-16 w-11 shrink-0 overflow-hidden rounded-sm bg-surface-2">
        {summary.posterPath && <img src={summary.posterPath} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-sm font-semibold text-text group-hover:text-accent">{summary.title}</span>
        {episode ? (
          <span className="truncate text-xs text-text-muted">
            <span className="font-mono text-text-subtle">{episodeCode(episode)}</span> · {episode.name}
          </span>
        ) : (
          <span className="text-xs text-text-muted">Vizyon tarihi</span>
        )}
      </span>
      <span
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full',
          episode ? 'bg-info/15 text-info' : 'bg-accent/15 text-accent',
        )}
        title={episode ? 'Yeni bölüm' : 'Film'}
      >
        {episode ? <Tv className="h-3.5 w-3.5" /> : <Clapperboard className="h-3.5 w-3.5" />}
      </span>
    </DetailLink>
  )
}

function BacklogCard({ summary, episodes }: Backlog) {
  const next = episodes[0]
  const markEpisodeWatched = useLibraryStore((s) => s.markEpisodeWatched)
  return (
    <Card className="flex items-center gap-3 p-3">
      <DetailLink mediaId={summary.id} mediaType="tv" className="h-20 w-14 shrink-0 overflow-hidden rounded-sm bg-surface-2">
        {summary.posterPath && <img src={summary.posterPath} alt="" loading="lazy" className="h-full w-full object-cover" />}
      </DetailLink>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <DetailLink mediaId={summary.id} mediaType="tv" className="truncate text-sm font-semibold text-text hover:text-accent">
          {summary.title}
        </DetailLink>
        <span className="text-xs text-text-muted">
          <span className="font-semibold text-accent">{episodes.length}</span> izlenmemiş bölüm
        </span>
        <span className="truncate text-xs text-text-subtle">
          Sıradaki: <span className="font-mono">{episodeCode(next)}</span> · {next.name}
        </span>
      </div>
      <button
        type="button"
        onClick={() => void markEpisodeWatched(summary.id, next.seasonNumber, next.episodeNumber, undefined, next.runtime ?? undefined)}
        aria-label={`${summary.title} ${episodeCode(next)} izlendi`}
        title="Sıradakini izlendi işaretle"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border text-text-muted transition-colors hover:border-success/50 hover:bg-success/10 hover:text-success"
      >
        <Check className="h-4 w-4" />
      </button>
    </Card>
  )
}
