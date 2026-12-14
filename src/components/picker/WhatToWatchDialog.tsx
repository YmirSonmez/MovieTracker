import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dices, Info, RotateCcw, Star } from 'lucide-react'
import { usePickerStore } from '@/store/pickerStore'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { queries, useQuery } from '@/services'
import { useRecommendations, useTasteProfile } from '@/hooks/useRecommendations'
import { quickMatch } from '@/utils/match'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { Button, Modal } from '@/components/ui'
import type { MediaSummary } from '@/types/media'

type Source = 'watchlist' | 'forYou'
type Kind = 'all' | 'movie' | 'tv'
type Length = 'any' | 'short' | 'long'

const LENGTHS: Record<Length, { label: string; test: (m?: number) => boolean }> = {
  any: { label: 'Fark etmez', test: () => true },
  short: { label: 'Kısa (≤ 100 dk)', test: (m) => m == null || m <= 100 },
  long: { label: 'Uzun (> 100 dk)', test: (m) => m == null || m > 100 },
}

const ROLL_STEPS = 14

/** Moods rather than raw genres: closer to how you actually decide.
 * Movie and TV genre ids both, since TMDB numbers them separately. */
const MOODS = {
  any: { label: 'Her ruh hali', genres: [] as number[] },
  light: { label: 'Kafa dağıtmalık', genres: [35, 16, 10751, 10762] },
  tense: { label: 'Gerilim', genres: [53, 80, 9648, 27] },
  deep: { label: 'Düşündüren', genres: [18, 99, 36, 878, 10765] },
  action: { label: 'Aksiyon & macera', genres: [28, 12, 14, 10759, 10752, 37] },
  heart: { label: 'Duygusal', genres: [10749, 10402] },
} as const
type Mood = keyof typeof MOODS

interface Pick {
  summary: MediaSummary
  /** 0-100, when there's enough history to say. */
  match: number | null
  reason?: string
}

/** Better fits come up more often, but anything can: squared, so a 90%
 * match is about twice as likely as a 65% one. */
function weightedPick(items: Pick[]): Pick {
  const weights = items.map((p) => Math.max(0.05, (p.match ?? 60) / 100) ** 2)
  let r = Math.random() * weights.reduce((a, b) => a + b, 0)
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]
    if (r <= 0) return items[i]
  }
  return items[items.length - 1]
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
        active ? 'border-accent/50 bg-accent/15 text-accent' : 'border-border text-text-muted hover:border-text-subtle/50 hover:text-text',
      )}
    >
      {children}
    </button>
  )
}

/**
 * "Ne izlesem?" - narrows the watchlist (or titles picked for the user by
 * the recommender) by type, length and mood, then spins through the
 * candidates and lands on one - better fits more often.
 */
export function WhatToWatchDialog() {
  const open = usePickerStore((s) => s.open)
  const setOpen = usePickerStore((s) => s.setOpen)
  const navigate = useNavigate()
  const entries = useLibraryStore((s) => s.entries)
  const cache = useMediaCacheStore((s) => s.items)
  const profile = useTasteProfile()

  const watchlist = useMemo(
    () =>
      Object.values(entries)
        .filter((e) => e.status === 'planned')
        .map((e) => cache[e.mediaId])
        .filter((s): s is MediaSummary => Boolean(s)),
    [entries, cache],
  )
  const [source, setSource] = useState<Source>('watchlist')
  const effectiveSource: Source = watchlist.length === 0 ? 'forYou' : source
  const wantForYou = open && effectiveSource === 'forYou'
  const popularMovies = useQuery(wantForYou ? queries.movieList('popular') : null)
  const popularShows = useQuery(wantForYou ? queries.tvList('popular') : null)
  const topMovies = useQuery(wantForYou ? queries.movieList('topRated') : null)
  const topShows = useQuery(wantForYou ? queries.tvList('topRated') : null)
  const pool = useMemo(
    () => [...(popularMovies.data ?? []), ...(popularShows.data ?? []), ...(topMovies.data ?? []), ...(topShows.data ?? [])],
    [popularMovies.data, popularShows.data, topMovies.data, topShows.data],
  )
  const forYou = useRecommendations(profile, pool, 40, wantForYou)
  const loading = wantForYou && (popularMovies.isLoading || popularShows.isLoading)

  const [kind, setKind] = useState<Kind>('all')
  const [length, setLength] = useState<Length>('any')
  const [mood, setMood] = useState<Mood>('any')

  const base = useMemo<Pick[]>(() => {
    if (effectiveSource === 'watchlist') return watchlist.map((summary) => ({ summary, match: quickMatch(summary, profile) }))
    const top = forYou[0]?.score ?? 1
    // Rank-based fit for recommendations: the engine already ordered them.
    return forYou.map((r) => ({
      summary: r.summary,
      match: quickMatch(r.summary, profile) === null ? null : Math.round(Math.max(45, Math.min(97, 60 + (r.score / top) * 37))),
      reason: r.reason || undefined,
    }))
  }, [effectiveSource, watchlist, forYou, profile])

  const candidates = useMemo(() => {
    const moodGenres: readonly number[] = MOODS[mood].genres
    return base.filter(
      ({ summary: s }) =>
        (kind === 'all' || s.mediaType === kind) &&
        (s.mediaType === 'tv' || LENGTHS[length].test(s.runtimeMinutes)) &&
        (moodGenres.length === 0 || s.genreIds.some((g) => moodGenres.includes(g))),
    )
  }, [base, kind, length, mood])

  const [shown, setShown] = useState<Pick | null>(null)
  const [rolling, setRolling] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (!open) {
      clearTimeout(timer.current)
      setRolling(false)
      setShown(null)
    }
  }, [open])

  function roll() {
    if (candidates.length === 0) return
    clearTimeout(timer.current)
    setRolling(true)
    let step = 0
    let last = shown?.summary.id
    const tick = () => {
      // Never the same title twice in a row, when there's a choice.
      const pool = candidates.length > 1 ? candidates.filter((c) => c.summary.id !== last) : candidates
      step += 1
      const final = step >= ROLL_STEPS
      const next = final ? weightedPick(pool) : pool[Math.floor(Math.random() * pool.length)]
      last = next.summary.id
      setShown(next)
      if (!final) timer.current = setTimeout(tick, 40 + step * step * 1.6)
      else setRolling(false)
    }
    tick()
  }

  const goToDetail = (item: MediaSummary) => {
    setOpen(false)
    navigate(item.mediaType === 'movie' ? ROUTES.movieDetail(item.id) : ROUTES.showDetail(item.id))
  }

  const item = shown?.summary

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Ne izlesem?"
      description="Birkaç tercih yap; zevkine uyanlar daha sık çıkar."
      className="w-[min(94vw,34rem)]"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          {watchlist.length > 0 && (
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              <Chip active={effectiveSource === 'watchlist'} onClick={() => setSource('watchlist')}>
                İzleme listem · {watchlist.length}
              </Chip>
              <Chip active={effectiveSource === 'forYou'} onClick={() => setSource('forYou')}>
                Sana göre
              </Chip>
            </div>
          )}
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {(['all', 'movie', 'tv'] as Kind[]).map((k) => (
              <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
                {k === 'all' ? 'Film + Dizi' : k === 'movie' ? 'Film' : 'Dizi'}
              </Chip>
            ))}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {(Object.keys(LENGTHS) as Length[]).map((l) => (
              <Chip key={l} active={length === l} onClick={() => setLength(l)}>
                {LENGTHS[l].label}
              </Chip>
            ))}
          </div>
          <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
            {(Object.keys(MOODS) as Mood[]).map((m) => (
              <Chip key={m} active={mood === m} onClick={() => setMood(m)}>
                {MOODS[m].label}
              </Chip>
            ))}
          </div>
        </div>

        <div className="relative flex min-h-[184px] items-center gap-4 overflow-hidden rounded-md border border-border bg-surface-2/60 p-3">
          {item ? (
            <>
              {item.backdropPath && (
                <img src={item.backdropPath} alt="" aria-hidden="true" className="absolute inset-0 -z-0 h-full w-full object-cover opacity-15 blur-md" />
              )}
              <div
                className={cn(
                  'relative aspect-2/3 w-28 shrink-0 overflow-hidden rounded-sm bg-surface shadow-xl shadow-black/40 transition-transform duration-150',
                  rolling ? 'scale-95' : 'scale-100',
                )}
              >
                {item.posterPath && <img src={item.posterPath} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="relative flex min-w-0 flex-1 flex-col gap-1.5" aria-live={rolling ? 'off' : 'polite'}>
                <p className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">
                  {rolling ? 'Seçiliyor…' : 'Bu akşam için'}
                  {!rolling && shown?.match != null && (
                    <span className={cn('font-mono normal-case tracking-normal', shown.match >= 80 ? 'text-success' : 'text-text-muted')}>
                      %{shown.match} uyum
                    </span>
                  )}
                </p>
                <h3 className="line-clamp-2 text-xl font-extrabold leading-tight tracking-tight text-text">{item.title}</h3>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-text-muted">
                  <span>{item.mediaType === 'tv' ? 'Dizi' : 'Film'}</span>
                  {item.year && <span>· {item.year}</span>}
                  {item.runtimeMinutes && item.mediaType === 'movie' && <span>· {item.runtimeMinutes} dk</span>}
                  {item.voteAverage != null && item.voteAverage > 0 && (
                    <span className="flex items-center gap-0.5 font-mono text-accent">
                      · <Star className="h-3 w-3" fill="currentColor" /> {item.voteAverage.toFixed(1)}
                    </span>
                  )}
                </p>
                {!rolling && shown?.reason && <p className="text-xs font-medium text-accent/80">{shown.reason}</p>}
                {!rolling && item.overview && <p className="line-clamp-3 text-xs leading-relaxed text-text-muted">{item.overview}</p>}
              </div>
            </>
          ) : (
            <div className="flex w-full flex-col items-center gap-2 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent/12 text-accent">
                <Dices className="h-6 w-6" />
              </span>
              <p className="text-sm text-text-muted">
                {candidates.length > 0
                  ? `${candidates.length} aday arasından birini seçeceğim.`
                  : loading
                    ? 'Adaylar yükleniyor…'
                    : 'Bu tercihlere uyan bir şey yok - birkaçını gevşet.'}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {shown && !rolling && (
            <Button variant="outline" onClick={() => goToDetail(shown.summary)}>
              <Info className="h-4 w-4" /> Detaylar
            </Button>
          )}
          <Button onClick={roll} disabled={rolling || candidates.length === 0}>
            {shown ? <RotateCcw className="h-4 w-4" /> : <Dices className="h-4 w-4" />}
            {shown ? 'Başka bir tane' : 'Seç'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
