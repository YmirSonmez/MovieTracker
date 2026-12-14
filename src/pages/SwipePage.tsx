import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, Check, EyeOff, Layers, Loader2, RotateCcw, Sparkles, Star, Undo2, X } from 'lucide-react'
import { fetchQuery, queries, type MovieListKind, type TVListKind } from '@/services'
import { mergeSuggestions, relatedTo, type Suggestion } from '@/services/swipeSuggestions'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useProfileStore } from '@/store/profileStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { genreName } from '@/data/genres'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui'
import type { MediaSummary } from '@/types/media'

type Mode = 'all' | 'movie' | 'tv'
type Action = 'watched' | 'watchlist' | 'skip' | 'dismiss'

interface HistoryItem {
  card: Suggestion
  action: Action
  rated: boolean
}

/** Titles the deck learns from: what's been seen, best-rated and most
 * recent first. */
function seedsFromLibrary(): MediaSummary[] {
  const { entries, watchRecords, episodeProgress } = useLibraryStore.getState()
  const ratings = useRatingsStore.getState().ratings
  const cache = useMediaCacheStore.getState().items
  const last = new Map<string, string>()
  const bump = (id: string, at: string | null | undefined) => {
    if (at && (last.get(id) ?? '') < at) last.set(id, at)
  }
  for (const r of watchRecords) bump(r.mediaId, r.watchedAt)
  for (const p of episodeProgress) if (p.watched) bump(p.showId, p.watchedAt)
  for (const e of Object.values(entries)) if (e.status === 'completed' || e.status === 'watching') bump(e.mediaId, e.updatedAt)
  return [...last.entries()]
    .map(([id, at]) => ({ summary: cache[id], at, rating: ratings[id]?.value ?? 0 }))
    .filter((x): x is { summary: MediaSummary; at: string; rating: number } => Boolean(x.summary))
    .sort((a, b) => b.rating - a.rating || b.at.localeCompare(a.at))
    .slice(0, 8)
    .map((x) => x.summary)
}

/** How many related titles a "seen it" pulls to the front of the deck. */
const CHAIN = 6

const MODES: { value: Mode; label: string }[] = [
  { value: 'all', label: 'Karışık' },
  { value: 'movie', label: 'Filmler' },
  { value: 'tv', label: 'Diziler' },
]

const MOVIE_SOURCES: MovieListKind[] = ['popular', 'topRated', 'trending']
const TV_SOURCES: TVListKind[] = ['popular', 'topRated', 'trending']
const MAX_PAGE = 8
/** Past this distance (px) a released card counts as swiped. */
const THRESHOLD = 110
const FLY_MS = 280

/** One page of every source list, interleaved movie/show so the deck
 * doesn't come in long runs of one kind. */
async function loadRound(mode: Mode, page: number): Promise<MediaSummary[]> {
  const movieLists = mode === 'tv' ? [] : MOVIE_SOURCES.map((k) => fetchQuery(queries.movieList(k, page)).catch(() => []))
  const tvLists = mode === 'movie' ? [] : TV_SOURCES.map((k) => fetchQuery(queries.tvList(k, page)).catch(() => []))
  const movies = (await Promise.all(movieLists)).flat()
  const shows = (await Promise.all(tvLists)).flat()
  const out: MediaSummary[] = []
  for (let i = 0; i < Math.max(movies.length, shows.length); i++) {
    if (movies[i]) out.push(movies[i])
    if (shows[i]) out.push(shows[i])
  }
  return out
}

/**
 * "Hızlı Tara": a deck of well-known titles, one card at a time. Swipe right
 * (or tap a star) for seen, up for the watchlist, left to pass. The fastest
 * way to fill a library from scratch - or to tidy recommendations later.
 */
export function SwipePage() {
  const [mode, setMode] = useState<Mode>('all')
  const [queue, setQueue] = useState<Suggestion[]>([])
  const [personal, setPersonal] = useState(false)
  const [loading, setLoading] = useState(true)
  const [exhausted, setExhausted] = useState(false)
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [celebrate, setCelebrate] = useState<number | null>(null)
  const historyRef = useRef<HistoryItem[]>([])
  const modeRef = useRef(mode)
  modeRef.current = mode
  const page = useRef(1)
  const offered = useRef(new Set<string>())
  const loadingRef = useRef(false)
  // Bumped on every reset, so a slower load for an earlier deck is dropped.
  const generation = useRef(0)

  const eligibleFor = useCallback((forMode: Mode) => {
    const { entries } = useLibraryStore.getState()
    const dismissed = new Set(useProfileStore.getState().profile.dismissedIds ?? [])
    return (s: MediaSummary) =>
      !offered.current.has(s.id) && !entries[s.id] && !dismissed.has(s.id) && Boolean(s.posterPath) && (forMode === 'all' || s.mediaType === forMode)
  }, [])

  const refill = useCallback(async (forMode: Mode, reset = false) => {
    if (loadingRef.current && !reset) return
    loadingRef.current = true
    setLoading(true)
    const gen = reset ? ++generation.current : generation.current
    const eligible = eligibleFor(forMode)
    const added: Suggestion[] = []
    if (reset) {
      page.current = 1
      offered.current = new Set()
      setQueue([])
      setExhausted(false)
      // First the titles most likely seen: ones linked to what's already
      // in the library (several links = near certain).
      const seeds = seedsFromLibrary()
      setPersonal(seeds.length > 0)
      if (seeds.length > 0) {
        const merged = mergeSuggestions(await Promise.all(seeds.map(relatedTo)))
        if (gen !== generation.current) {
          loadingRef.current = false
          return
        }
        for (const card of merged) {
          if (!eligible(card.summary)) continue
          offered.current.add(card.summary.id)
          added.push(card)
        }
      }
    }
    // Keep going until a few new titles turn up or the lists run dry.
    while (added.length < 8 && page.current <= MAX_PAGE) {
      const round = await loadRound(forMode, page.current++)
      if (gen !== generation.current) {
        loadingRef.current = false
        return
      }
      if (round.length === 0) {
        page.current = MAX_PAGE + 1
        break
      }
      // The same title often sits on several lists at once.
      for (const s of round) {
        if (!eligible(s)) continue
        offered.current.add(s.id)
        added.push({ summary: s, score: 0 })
      }
    }
    setQueue((q) => [...q, ...added])
    if (page.current > MAX_PAGE) setExhausted(true)
    setLoading(false)
    loadingRef.current = false
  }, [eligibleFor])

  useEffect(() => {
    void refill(mode, true)
  }, [mode, refill])

  useEffect(() => {
    if (!loading && !exhausted && queue.length < 5) void refill(mode)
  }, [queue.length, loading, exhausted, mode, refill])

  const counts = useMemo(() => {
    const c = { watched: 0, watchlist: 0, skip: 0, dismiss: 0 }
    for (const h of history) c[h.action] += 1
    return c
  }, [history])

  const act = useCallback((card: Suggestion, action: Action, rating?: number) => {
    const { summary } = card
    void useMediaCacheStore.getState().cache([summary])
    const library = useLibraryStore.getState()
    if (action === 'watched') {
      void library.markWatched(summary.id, summary.mediaType, undefined, summary.runtimeMinutes)
      if (rating) void useRatingsStore.getState().setRating(summary.id, summary.mediaType, rating)
    } else if (action === 'watchlist') {
      void library.addToWatchlist(summary.id, summary.mediaType)
    } else if (action === 'dismiss') {
      const profile = useProfileStore.getState()
      void profile.updateProfile({ dismissedIds: [...(profile.profile.dismissedIds ?? []), summary.id] })
    }
    setQueue((q) => q.filter((c) => c.summary.id !== summary.id))
    if (action === 'watched') {
      // Seen this? Then its neighbours are likely seen too - pull them in
      // right behind the card already waiting.
      const gen = generation.current
      void relatedTo(summary).then((related) => {
        if (gen !== generation.current) return
        const eligible = eligibleFor(modeRef.current)
        const fresh = mergeSuggestions([related]).filter((c) => eligible(c.summary)).slice(0, CHAIN)
        for (const c of fresh) offered.current.add(c.summary.id)
        if (fresh.length) setQueue((q) => [...q.slice(0, 1), ...fresh, ...q.slice(1)])
      })
    }
    const next = [...historyRef.current, { card, action, rated: Boolean(rating) }]
    historyRef.current = next
    setHistory(next)
    const kept = next.filter((x) => x.action === 'watched' || x.action === 'watchlist').length
    if ((action === 'watched' || action === 'watchlist') && kept % 10 === 0) setCelebrate(kept)
  }, [eligibleFor])

  const undo = useCallback(() => {
    const last = historyRef.current[historyRef.current.length - 1]
    if (!last) return
    {
      const { card, action, rated } = last
      const { summary } = card
      const library = useLibraryStore.getState()
      if (action === 'watched') {
        void library.markUnwatched(summary.id)
        if (rated) void useRatingsStore.getState().clearRating(summary.id)
      } else if (action === 'watchlist') {
        void library.removeFromWatchlist(summary.id)
      } else if (action === 'dismiss') {
        const profile = useProfileStore.getState()
        void profile.updateProfile({ dismissedIds: (profile.profile.dismissedIds ?? []).filter((id) => id !== summary.id) })
      }
      setQueue((q) => [card, ...q.filter((c) => c.summary.id !== summary.id)])
      historyRef.current = historyRef.current.slice(0, -1)
      setHistory(historyRef.current)
    }
  }, [])

  useEffect(() => {
    if (celebrate === null) return
    const t = setTimeout(() => setCelebrate(null), 2200)
    return () => clearTimeout(t)
  }, [celebrate])

  const top = queue[0]
  const done = !top && !loading && exhausted

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 py-4 sm:py-6">
      <header className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-accent">
            <Layers className="h-3.5 w-3.5" /> Hızlı Tara
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-text">Bunları izledin mi?</h1>
          <p className="mt-0.5 text-xs text-text-subtle">{personal ? 'İzlediklerine bakarak seçiyorum; her “izledim” desteyi daha da isabetli yapar.' : 'Popülerlerle başlıyorum; birkaç “izledim” sonra deste sana göre şekillenir.'}</p>
        </div>
        <div className="flex shrink-0 gap-1.5 whitespace-nowrap font-mono text-xs" aria-live="polite">
          <span className="rounded-full bg-success/15 px-2 py-1 font-semibold text-success" title="İzledim">✓ {counts.watched}</span>
          <span className="rounded-full bg-accent/15 px-2 py-1 font-semibold text-accent" title="Listeme">＋ {counts.watchlist}</span>
        </div>
      </header>

      <div className="flex gap-1 rounded-full bg-surface p-1 ring-1 ring-border" role="tablist" aria-label="Deste türü">
        {MODES.map((m) => (
          <button
            key={m.value}
            type="button"
            role="tab"
            aria-selected={mode === m.value}
            onClick={() => setMode(m.value)}
            className={cn(
              'flex-1 rounded-full py-1.5 text-sm font-semibold transition-colors',
              mode === m.value ? 'bg-accent text-accent-foreground' : 'text-text-muted hover:text-text',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="relative mx-auto w-full max-w-[clamp(220px,calc((100dvh-26rem)*2/3),100%)]">
        {done ? (
          <DeckDone counts={counts} onRestart={() => refill(mode, true)} />
        ) : !top ? (
          <div className="flex aspect-[2/3] items-center justify-center rounded-lg bg-surface ring-1 ring-border">
            <Loader2 className="h-6 w-6 animate-spin text-text-subtle" />
          </div>
        ) : (
          <Deck queue={queue} onAct={act} onUndo={undo} canUndo={history.length > 0} />
        )}
        {celebrate !== null && <Celebration count={celebrate} />}
      </div>

      <p className="text-center text-xs text-text-subtle">
        → <span className="text-text-muted">izledim</span> · ↑ <span className="text-text-muted">listeme</span> · ←{' '}
        <span className="text-text-muted">geç</span> · ↓ <span className="text-text-muted">ilgilenmiyorum</span> · 1–5 puanla
      </p>
    </div>
  )
}

function Deck({ queue, onAct, onUndo, canUndo }: { queue: Suggestion[]; onAct: (s: Suggestion, a: Action, rating?: number) => void; onUndo: () => void; canUndo: boolean }) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false })
  const [fly, setFly] = useState<{ action: Action; rating?: number } | null>(null)
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const top = queue[0]

  const commit = useCallback(
    (action: Action, rating?: number) => {
      if (fly || !top) return
      setFly({ action, rating })
      setTimeout(() => {
        onAct(top, action, rating)
        setFly(null)
        setDrag({ x: 0, y: 0, active: false })
      }, FLY_MS)
    },
    [fly, top, onAct],
  )

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)) return
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const map: Record<string, () => void> = {
        ArrowRight: () => commit('watched'),
        ArrowLeft: () => commit('skip'),
        ArrowUp: () => commit('watchlist'),
        ArrowDown: () => commit('dismiss'),
        Backspace: onUndo,
        z: onUndo,
      }
      const rating = Number(e.key)
      const run = map[e.key] ?? (rating >= 1 && rating <= 5 ? () => commit('watched', rating) : null)
      if (!run) return
      e.preventDefault()
      run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [commit, onUndo])

  const flyTo = fly
    ? { watched: { x: 600, y: 40 }, skip: { x: -600, y: 40 }, watchlist: { x: 0, y: -900 }, dismiss: { x: 0, y: 900 } }[fly.action]
    : null
  const x = flyTo?.x ?? drag.x
  const y = flyTo?.y ?? drag.y
  const dist = Math.min(1, Math.hypot(x, y) / 160)
  const intent: Action | null =
    fly?.action ?? (Math.abs(drag.y) > Math.abs(drag.x) ? (drag.y < -40 ? 'watchlist' : drag.y > 40 ? 'dismiss' : null) : drag.x > 40 ? 'watched' : drag.x < -40 ? 'skip' : null)

  function onPointerDown(e: React.PointerEvent) {
    if (fly || (e.target as HTMLElement).closest('button, a')) return
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ x: 0, y: 0, active: true })
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!start.current || start.current.id !== e.pointerId) return
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true })
  }
  function onPointerUp() {
    if (!start.current) return
    start.current = null
    const { x: dx, y: dy } = drag
    if (Math.abs(dy) > Math.abs(dx) && dy < -THRESHOLD) commit('watchlist')
    else if (Math.abs(dy) > Math.abs(dx) && dy > THRESHOLD * 1.3) commit('dismiss')
    else if (dx > THRESHOLD) commit('watched')
    else if (dx < -THRESHOLD) commit('skip')
    else setDrag({ x: 0, y: 0, active: false })
  }

  return (
    <div className="flex flex-col">
      <div className="relative aspect-[2/3]">
        {queue
          .slice(0, 3)
          .reverse()
          .map((card, revIndex, arr) => {
            const depth = arr.length - 1 - revIndex
            const isTop = depth === 0
            // Cards behind move up a step as the top one leaves.
            const lift = isTop ? 0 : Math.max(0, depth - dist)
            const style: CSSProperties = isTop
              ? {
                  transform: `translate(${x}px, ${y}px) rotate(${x / 18}deg)`,
                  transition: drag.active && !fly ? 'none' : `transform ${FLY_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`,
                  touchAction: 'none',
                }
              : {
                  transform: `translateY(${lift * 14}px) scale(${1 - lift * 0.05})`,
                  transition: drag.active && !fly ? 'none' : 'transform 260ms ease-out',
                  opacity: 1 - lift * 0.25,
                }
            return (
              <div
                key={card.summary.id}
                className={cn('absolute inset-0 select-none', isTop && 'cursor-grab active:cursor-grabbing')}
                style={style}
                onPointerDown={isTop ? onPointerDown : undefined}
                onPointerMove={isTop ? onPointerMove : undefined}
                onPointerUp={isTop ? onPointerUp : undefined}
                onPointerCancel={isTop ? onPointerUp : undefined}
              >
                <SwipeCard summary={card.summary} reason={card.reason} intent={isTop ? intent : null} strength={isTop ? dist : 0} onRate={isTop ? (r) => commit('watched', r) : undefined} />
              </div>
            )
          })}
      </div>

      <div className="mt-4 flex items-center justify-center gap-3">
        <RoundButton label="Geri al" onClick={onUndo} disabled={!canUndo} size="sm">
          <Undo2 className="h-4 w-4" />
        </RoundButton>
        <RoundButton label="Geç" onClick={() => commit('skip')} className="text-text-muted">
          <X className="h-6 w-6" />
        </RoundButton>
        <RoundButton label="İzleme listeme ekle" onClick={() => commit('watchlist')} className="text-accent">
          <Bookmark className="h-5 w-5" />
        </RoundButton>
        <RoundButton label="İzledim" onClick={() => commit('watched')} className="bg-success/15 text-success ring-success/30">
          <Check className="h-6 w-6" strokeWidth={2.5} />
        </RoundButton>
        <RoundButton label="İlgilenmiyorum" onClick={() => commit('dismiss')} size="sm">
          <EyeOff className="h-4 w-4" />
        </RoundButton>
      </div>
    </div>
  )
}

const STAMPS: Record<Action, { text: string; className: string }> = {
  watched: { text: 'İZLEDİM', className: 'left-5 top-6 -rotate-12 border-success text-success' },
  skip: { text: 'GEÇ', className: 'right-5 top-6 rotate-12 border-white/80 text-white/90' },
  watchlist: { text: 'LİSTEME', className: 'left-1/2 top-1/3 -translate-x-1/2 -rotate-6 border-accent text-accent' },
  dismiss: { text: 'İLGİLENMİYORUM', className: 'left-1/2 top-8 -translate-x-1/2 rotate-3 border-danger text-danger' },
}

function SwipeCard({ summary, reason, intent, strength, onRate }: { summary: MediaSummary; reason?: string; intent: Action | null; strength: number; onRate?: (rating: number) => void }) {
  const [hover, setHover] = useState(0)
  const genres = summary.genreIds.slice(0, 2).map(genreName)
  return (
    <div className="relative h-full w-full overflow-hidden rounded-lg bg-surface shadow-2xl shadow-black/50 ring-1 ring-white/10">
      <img src={summary.posterPath!} alt="" className="absolute inset-0 h-full w-full object-cover" draggable={false} />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
      {reason && (
        <span className="absolute left-3 top-3 flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold text-white/90 ring-1 ring-white/15 backdrop-blur-md">
          <Sparkles className="h-3 w-3 shrink-0 text-accent" />
          <span className="truncate">{reason}</span>
        </span>
      )}
      {intent && (
        <span
          className={cn('absolute rounded-md border-4 px-3 py-1 text-2xl font-black tracking-wider backdrop-blur-[2px]', STAMPS[intent].className)}
          style={{ opacity: Math.min(1, strength * 1.6) }}
        >
          {STAMPS[intent].text}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 p-5">
        <p className="text-xs font-semibold text-white/70">
          {summary.mediaType === 'movie' ? 'Film' : 'Dizi'}
          {summary.year ? ` · ${summary.year}` : ''}
          {genres.length > 0 ? ` · ${genres.join(', ')}` : ''}
          {summary.voteAverage ? (
            <span className="ml-1.5 inline-flex items-center gap-0.5 text-accent">
              <Star className="h-3 w-3" fill="currentColor" /> {summary.voteAverage.toFixed(1)}
            </span>
          ) : null}
        </p>
        <h2 className="mt-1 text-2xl leading-tight font-extrabold text-white text-balance">{summary.title}</h2>
        {summary.overview && <p className="mt-1.5 line-clamp-2 text-sm text-white/70">{summary.overview}</p>}
        {onRate && (
          <div className="mt-3 flex items-center gap-2">
            <span className="shrink-0 whitespace-nowrap text-xs text-white/60">İzlediysen puanla</span>
            <div className="flex" onPointerLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} yıldız ver ve izledim say`}
                  onPointerEnter={() => setHover(n)}
                  onClick={() => onRate(n)}
                  className="p-0.5 text-white/45 transition-transform hover:scale-125"
                >
                  <Star className={cn('h-5 w-5', n <= hover && 'text-accent')} fill={n <= hover ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function RoundButton({
  label,
  onClick,
  disabled,
  size = 'md',
  className,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  size?: 'sm' | 'md'
  className?: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex items-center justify-center rounded-full bg-surface text-text ring-1 ring-border transition-[transform,background-color] hover:bg-surface-2 active:scale-90 disabled:opacity-35',
        size === 'md' ? 'h-14 w-14' : 'h-10 w-10 text-text-subtle',
        className,
      )}
    >
      {children}
    </button>
  )
}

function DeckDone({ counts, onRestart }: { counts: Record<Action, number>; onRestart: () => void }) {
  return (
    <div className="flex aspect-[2/3] flex-col items-center justify-center gap-4 rounded-lg bg-surface p-6 text-center ring-1 ring-border">
      <div className="text-6xl" aria-hidden="true">
        🍿
      </div>
      <h2 className="text-2xl font-extrabold tracking-tight text-text">Deste bitti!</h2>
      <p className="text-sm text-text-muted">
        <span className="font-semibold text-success">{counts.watched}</span> izledim, <span className="font-semibold text-accent">{counts.watchlist}</span> listeye,{' '}
        {counts.skip + counts.dismiss} geçildi.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to={ROUTES.library}>Kitaplığım</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link to={ROUTES.watchlist}>İzleme listem</Link>
        </Button>
        <Button variant="ghost" onClick={onRestart}>
          <RotateCcw className="h-4 w-4" /> Geçtiklerimi tekrar göster
        </Button>
      </div>
    </div>
  )
}

const CONFETTI = ['🎉', '🍿', '⭐', '🎬', '✨', '🎞️']

function Celebration({ count }: { count: number }) {
  const pieces = useMemo(
    () =>
      Array.from({ length: 22 }, (_, i) => ({
        emoji: CONFETTI[i % CONFETTI.length],
        x: Math.round((Math.random() - 0.5) * 340),
        y: Math.round(-120 - Math.random() * 260),
        r: Math.round((Math.random() - 0.5) * 540),
        delay: Math.round(Math.random() * 120),
      })),
    [],
  )
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center" aria-live="polite">
      {pieces.map((p, i) => (
        <span
          key={i}
          aria-hidden="true"
          className="swipe-confetti absolute text-2xl"
          style={{ '--x': `${p.x}px`, '--y': `${p.y}px`, '--r': `${p.r}deg`, animationDelay: `${p.delay}ms` } as CSSProperties}
        >
          {p.emoji}
        </span>
      ))}
      <div className="wr-pop rounded-full bg-accent px-5 py-2.5 text-base font-extrabold text-accent-foreground shadow-2xl shadow-black/50">
        {count} yapım eklendi! 🎉
      </div>
    </div>
  )
}
