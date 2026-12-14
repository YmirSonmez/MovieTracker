import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { CalendarHeart, Clapperboard, Crown, Flame, Play, Star, Timer, Tv } from 'lucide-react'
import { ROUTES } from '@/utils/routes'
import { genreName } from '@/data/genres'
import { formatWatchTime } from '@/utils/stats'
import { DetailLink } from '@/components/media/DetailLink'
import type { MediaSummary } from '@/types/media'
import type { EpisodeProgress, Rating, WatchRecord } from '@/types/watch'

const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

interface Props {
  year: number
  watchRecords: WatchRecord[]
  episodeProgress: EpisodeProgress[]
  ratings: Record<string, Rating>
  mediaCache: Record<string, MediaSummary>
}

function topOf<K>(map: Map<K, number>): [K, number] | null {
  let best: [K, number] | null = null
  for (const entry of map) if (!best || entry[1] > best[1]) best = entry
  return best
}

/** A "wrapped"-style summary of one year: the headline numbers and the
 * standouts (favorite genre, most binged show, best-rated title, busiest
 * month and weekday). */
export function YearInReview({ year, watchRecords, episodeProgress, ratings, mediaCache }: Props) {
  const data = useMemo(() => {
    const inYear = (iso: string | null | undefined) => Boolean(iso) && new Date(iso!).getFullYear() === year
    const movies = watchRecords.filter((r) => r.mediaType === 'movie' && inYear(r.watchedAt))
    const episodes = episodeProgress.filter((p) => p.watched && inYear(p.watchedAt))
    const minutes = movies.reduce((n, r) => n + (r.runtimeMinutes ?? mediaCache[r.mediaId]?.runtimeMinutes ?? 0), 0) + episodes.reduce((n, p) => n + (p.runtimeMinutes ?? 0), 0)

    const perShow = new Map<string, number>()
    for (const p of episodes) perShow.set(p.showId, (perShow.get(p.showId) ?? 0) + 1)
    const binged = topOf(perShow)

    const genres = new Map<number, number>()
    const titleIds = new Set([...movies.map((m) => m.mediaId), ...perShow.keys()])
    for (const id of titleIds) for (const g of mediaCache[id]?.genreIds ?? []) genres.set(g, (genres.get(g) ?? 0) + 1)
    const genre = topOf(genres)

    const months = new Map<number, number>()
    const weekdays = new Map<number, number>()
    for (const iso of [...movies.map((m) => m.watchedAt), ...episodes.map((e) => e.watchedAt!)]) {
      const d = new Date(iso)
      months.set(d.getMonth(), (months.get(d.getMonth()) ?? 0) + 1)
      weekdays.set(d.getDay(), (weekdays.get(d.getDay()) ?? 0) + 1)
    }

    const best = [...titleIds]
      .map((id) => ({ id, rating: ratings[id]?.value ?? 0 }))
      .filter((r) => r.rating > 0)
      .sort((a, b) => b.rating - a.rating)[0]

    return {
      movies: movies.length,
      episodes: episodes.length,
      shows: perShow.size,
      minutes,
      binged: binged ? { summary: mediaCache[binged[0]], count: binged[1] } : null,
      genre: genre ? genreName(genre[0]) : null,
      month: topOf(months),
      weekday: topOf(weekdays),
      best: best ? { summary: mediaCache[best.id], rating: best.rating } : null,
    }
  }, [year, watchRecords, episodeProgress, ratings, mediaCache])

  if (data.movies + data.episodes === 0) return null
  const hero = data.best?.summary ?? data.binged?.summary

  return (
    <section className="relative isolate overflow-hidden rounded-lg border border-accent/20 bg-surface p-5 sm:p-7">
      {hero?.backdropPath && (
        <img src={hero.backdropPath} alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full object-cover opacity-20 blur-sm" />
      )}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-br from-accent/20 via-surface/90 to-[color-mix(in_srgb,var(--chart-series-2)_18%,transparent)]" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">{year} özetin</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-text sm:text-3xl">
            {formatWatchTime(data.minutes)} ekran başında
          </h2>
        </div>
        <Link
          to={ROUTES.wrapped(year)}
          className="inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 text-sm font-semibold text-accent-foreground transition-[filter,transform] hover:brightness-110 active:scale-[0.97]"
        >
          <Play className="h-3.5 w-3.5" fill="currentColor" /> Hikâyeyi izle
        </Link>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Big icon={Clapperboard} value={data.movies} label="film" />
        <Big icon={Tv} value={data.shows} label="dizi" />
        <Big icon={Flame} value={data.episodes} label="bölüm" />
        <Big icon={Timer} value={Math.round(data.minutes / 60)} label="saat" />
      </div>
      <div className="mt-5 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
        {data.genre && <Fact icon={Crown} label="En sevdiğin tür" value={data.genre} />}
        {data.month && <Fact icon={CalendarHeart} label="En yoğun ay" value={`${MONTH_NAMES[data.month[0]]} · ${data.month[1]} izleme`} />}
        {data.weekday && <Fact icon={CalendarHeart} label="En çok izlediğin gün" value={WEEKDAYS[data.weekday[0]]} />}
        {data.binged?.summary && (
          <Fact
            icon={Flame}
            label="Bir solukta"
            value={
              <DetailLink mediaId={data.binged.summary.id} mediaType="tv" className="hover:text-accent">
                {data.binged.summary.title} · {data.binged.count} bölüm
              </DetailLink>
            }
          />
        )}
        {data.best?.summary && (
          <Fact
            icon={Star}
            label="En yüksek puanın"
            value={
              <DetailLink mediaId={data.best.summary.id} mediaType={data.best.summary.mediaType} className="hover:text-accent">
                {data.best.summary.title} · {data.best.rating}/5
              </DetailLink>
            }
          />
        )}
      </div>
    </section>
  )
}

function Big({ icon: Icon, value, label }: { icon: typeof Star; value: number; label: string }) {
  return (
    <div className="rounded-md border border-white/10 bg-bg/40 p-3 backdrop-blur-sm">
      <Icon className="h-4 w-4 text-accent" />
      <p className="mt-1 font-mono text-2xl font-bold text-text">{value}</p>
      <p className="text-xs text-text-subtle">{label}</p>
    </div>
  )
}

function Fact({ icon: Icon, label, value }: { icon: typeof Star; label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-md bg-bg/30 px-3 py-2">
      <Icon className="h-4 w-4 shrink-0 text-accent" />
      <span className="text-text-subtle">{label}</span>
      <span className="ml-auto truncate text-right font-semibold text-text">{value}</span>
    </div>
  )
}
