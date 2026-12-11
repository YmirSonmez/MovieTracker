import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dices, Info, RotateCcw, Star } from 'lucide-react'
import { usePickerStore } from '@/store/pickerStore'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { queries, useQuery } from '@/services'
import { useDismissedIds, useSeenIds } from '@/hooks/useSeenFilter'
import { genreName } from '@/data/genres'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { Button, Modal } from '@/components/ui'
import type { MediaSummary } from '@/types/media'

type Source = 'watchlist' | 'popular'
type Kind = 'all' | 'movie' | 'tv'
type Length = 'any' | 'short' | 'long'

const LENGTHS: Record<Length, { label: string; test: (m?: number) => boolean }> = {
  any: { label: 'Fark etmez', test: () => true },
  short: { label: 'Kısa (≤ 100 dk)', test: (m) => m == null || m <= 100 },
  long: { label: 'Uzun (> 100 dk)', test: (m) => m == null || m > 100 },
}

const ROLL_STEPS = 14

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
 * "Ne izlesem?" - narrows the watchlist (or, if that's empty or the user
 * prefers, this week's unseen popular titles) by type, length and genre,
 * then spins through the candidates and lands on one.
 */
export function WhatToWatchDialog() {
  const open = usePickerStore((s) => s.open)
  const setOpen = usePickerStore((s) => s.setOpen)
  const navigate = useNavigate()
  const entries = useLibraryStore((s) => s.entries)
  const cache = useMediaCacheStore((s) => s.items)
  const seen = useSeenIds()
  const dismissed = useDismissedIds()

  const watchlist = useMemo(
    () =>
      Object.values(entries)
        .filter((e) => e.status === 'planned')
        .map((e) => cache[e.mediaId])
        .filter((s): s is MediaSummary => Boolean(s)),
    [entries, cache],
  )
  const [source, setSource] = useState<Source>('watchlist')
  const effectiveSource: Source = watchlist.length === 0 ? 'popular' : source
  const trendingMovies = useQuery(open && effectiveSource === 'popular' ? queries.movieList('popular') : null)
  const trendingShows = useQuery(open && effectiveSource === 'popular' ? queries.tvList('popular') : null)

  const [kind, setKind] = useState<Kind>('all')
  const [length, setLength] = useState<Length>('any')
  const [genre, setGenre] = useState<number | null>(null)

  const base = useMemo(() => {
    if (effectiveSource === 'watchlist') return watchlist
    return [...(trendingMovies.data ?? []), ...(trendingShows.data ?? [])].filter((s) => !seen.has(s.id) && !dismissed.has(s.id) && !entries[s.id])
  }, [effectiveSource, watchlist, trendingMovies.data, trendingShows.data, seen, dismissed, entries])

  const genres = useMemo(() => {
    const count = new Map<number, number>()
    for (const item of base) for (const g of item.genreIds) count.set(g, (count.get(g) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id)
  }, [base])

  const candidates = useMemo(
    () =>
      base.filter(
        (s) =>
          (kind === 'all' || s.mediaType === kind) &&
          (s.mediaType === 'tv' || LENGTHS[length].test(s.runtimeMinutes)) &&
          (genre === null || s.genreIds.includes(genre)),
      ),
    [base, kind, length, genre],
  )

  const [shown, setShown] = useState<MediaSummary | null>(null)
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
    let last = shown?.id
    const tick = () => {
      // Never the same title twice in a row, when there's a choice.
      const pool = candidates.length > 1 ? candidates.filter((c) => c.id !== last) : candidates
      const next = pool[Math.floor(Math.random() * pool.length)]
      last = next.id
      setShown(next)
      step += 1
      if (step < ROLL_STEPS) timer.current = setTimeout(tick, 40 + step * step * 1.6)
      else setRolling(false)
    }
    tick()
  }

  const goToDetail = (item: MediaSummary) => {
    setOpen(false)
    navigate(item.mediaType === 'movie' ? ROUTES.movieDetail(item.id) : ROUTES.showDetail(item.id))
  }

  return (
    <Modal
      open={open}
      onOpenChange={setOpen}
      title="Ne izlesem?"
      description="Birkaç tercih yap, gerisini şansa bırak."
      className="w-[min(94vw,34rem)]"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          {watchlist.length > 0 && (
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              <Chip active={effectiveSource === 'watchlist'} onClick={() => setSource('watchlist')}>
                İzleme listem · {watchlist.length}
              </Chip>
              <Chip active={effectiveSource === 'popular'} onClick={() => setSource('popular')}>
                Popülerlerden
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
          {genres.length > 0 && (
            <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1">
              <Chip active={genre === null} onClick={() => setGenre(null)}>
                Her tür
              </Chip>
              {genres.map((g) => (
                <Chip key={g} active={genre === g} onClick={() => setGenre(genre === g ? null : g)}>
                  {genreName(g)}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <div className="relative flex min-h-[184px] items-center gap-4 overflow-hidden rounded-md border border-border bg-surface-2/60 p-3">
          {shown ? (
            <>
              {shown.backdropPath && (
                <img src={shown.backdropPath} alt="" aria-hidden="true" className="absolute inset-0 -z-0 h-full w-full object-cover opacity-15 blur-md" />
              )}
              <div
                className={cn(
                  'relative aspect-2/3 w-28 shrink-0 overflow-hidden rounded-sm bg-surface shadow-xl shadow-black/40 transition-transform duration-150',
                  rolling ? 'scale-95' : 'scale-100',
                )}
              >
                {shown.posterPath && <img src={shown.posterPath} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="relative flex min-w-0 flex-1 flex-col gap-1.5" aria-live={rolling ? 'off' : 'polite'}>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">{rolling ? 'Seçiliyor…' : 'Bu akşam için'}</p>
                <h3 className="line-clamp-2 text-xl font-extrabold leading-tight tracking-tight text-text">{shown.title}</h3>
                <p className="flex flex-wrap items-center gap-x-2 text-xs text-text-muted">
                  <span>{shown.mediaType === 'tv' ? 'Dizi' : 'Film'}</span>
                  {shown.year && <span>· {shown.year}</span>}
                  {shown.runtimeMinutes && shown.mediaType === 'movie' && <span>· {shown.runtimeMinutes} dk</span>}
                  {shown.voteAverage != null && shown.voteAverage > 0 && (
                    <span className="flex items-center gap-0.5 font-mono text-accent">
                      · <Star className="h-3 w-3" fill="currentColor" /> {shown.voteAverage.toFixed(1)}
                    </span>
                  )}
                </p>
                {!rolling && shown.overview && <p className="line-clamp-3 text-xs leading-relaxed text-text-muted">{shown.overview}</p>}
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
                  : effectiveSource === 'popular' && (trendingMovies.isLoading || trendingShows.isLoading)
                    ? 'Adaylar yükleniyor…'
                    : 'Bu tercihlere uyan bir şey yok - birkaçını gevşet.'}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          {shown && !rolling && (
            <Button variant="outline" onClick={() => goToDetail(shown)}>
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
