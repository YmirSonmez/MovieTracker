import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Dna, SkipForward, Sparkles, Star, Undo2 } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { Button } from '@/components/ui'
import { RATE_SKIP_KEY, readRateSkipped, unratedTitles } from '@/utils/unrated'

const WORDS: Record<number, string> = {
  0.5: 'Berbat',
  1: 'Kötü',
  1.5: 'Zayıf',
  2: 'Vasat altı',
  2.5: 'Vasat',
  3: 'İdare eder',
  3.5: 'İyi',
  4: 'Çok iyi',
  4.5: 'Harika',
  5: 'Başyapıt',
}

function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days < 1) return 'bugün izledin'
  if (days < 7) return `${days} gün önce izledin`
  if (days < 30) return `${Math.floor(days / 7)} hafta önce izledin`
  if (days < 365) return `${Math.floor(days / 30)} ay önce izledin`
  return `${Math.floor(days / 365)} yıl önce izledin`
}

/** Five big stars, each split in two halves; hover previews, tap commits. */
function TapStars({ onRate }: { onRate: (value: number) => void }) {
  const [preview, setPreview] = useState(0)
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="flex" onPointerLeave={() => setPreview(0)} role="radiogroup" aria-label="Puan ver">
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = Math.max(0, Math.min(1, preview - (star - 1)))
          return (
            <span key={star} className="relative h-12 w-12 sm:h-14 sm:w-14">
              <Star className="absolute inset-1 h-10 w-10 text-border sm:h-12 sm:w-12" strokeWidth={1.4} />
              <span className="absolute inset-1 overflow-hidden transition-[width] duration-100" style={{ width: `${fill * 100}%` }}>
                <Star className="h-10 w-10 text-accent sm:h-12 sm:w-12" strokeWidth={1.4} fill="currentColor" />
              </span>
              {[star - 0.5, star].map((v, half) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={false}
                  aria-label={`${v} yıldız - ${WORDS[v]}`}
                  onPointerEnter={() => setPreview(v)}
                  onFocus={() => setPreview(v)}
                  onClick={() => onRate(v)}
                  className={cn('absolute inset-y-0 w-1/2 focus-visible:outline-none', half === 0 ? 'left-0' : 'right-0')}
                />
              ))}
            </span>
          )
        })}
      </div>
      <p className="h-5 text-sm font-medium text-text-muted" aria-live="polite">
        {preview > 0 ? (
          <>
            <span className="font-mono text-accent">{preview.toLocaleString('tr-TR')}</span> · {WORDS[preview]}
          </>
        ) : (
          'Bir yıldıza dokun'
        )}
      </p>
    </div>
  )
}

/**
 * "Hızlı Puanla": everything you've watched but never rated, one card at a
 * time - tap a star and the next one slides in. Every rating sharpens the
 * recommender. Keys: 1-5 rate, → skip, Backspace undo.
 */
export function RateSessionPage() {
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const cache = useMediaCacheStore((s) => s.items)
  const [skipped, setSkipped] = useState(readRateSkipped)
  const history = useRef<{ id: string; kind: 'rated' | 'skipped' }[]>([])
  const [rated, setRated] = useState(0)
  const [leaving, setLeaving] = useState<'rate' | 'skip' | null>(null)

  // Fixed when the session opens, so rating doesn't reshuffle the deck.
  const [total] = useState(() => unratedTitles(entries, watchRecords, episodeProgress, ratings, cache, skipped).length)
  const queue = useMemo(
    () => unratedTitles(entries, watchRecords, episodeProgress, ratings, cache, skipped),
    [entries, watchRecords, episodeProgress, ratings, cache, skipped],
  )
  const current = queue[0]
  const nextUp = queue[1]
  const done = total - queue.length

  function advance(kind: 'rate' | 'skip', act: () => void) {
    if (!current || leaving) return
    setLeaving(kind)
    window.setTimeout(() => {
      act()
      setLeaving(null)
    }, 220)
  }

  function rate(value: number) {
    const c = current
    if (!c) return
    advance('rate', () => {
      void useRatingsStore.getState().setRating(c.summary.id, c.summary.mediaType, value)
      history.current.push({ id: c.summary.id, kind: 'rated' })
      setRated((n) => n + 1)
    })
  }

  function skip() {
    const c = current
    if (!c) return
    advance('skip', () => {
      const next = new Set(skipped).add(c.summary.id)
      localStorage.setItem(RATE_SKIP_KEY, JSON.stringify([...next]))
      history.current.push({ id: c.summary.id, kind: 'skipped' })
      setSkipped(next)
    })
  }

  function undo() {
    const last = history.current.pop()
    if (!last) return
    if (last.kind === 'rated') {
      void useRatingsStore.getState().clearRating(last.id)
      setRated((n) => n - 1)
    } else {
      const next = new Set(skipped)
      next.delete(last.id)
      localStorage.setItem(RATE_SKIP_KEY, JSON.stringify([...next]))
      setSkipped(next)
    }
  }

  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {})
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.metaKey || e.ctrlKey) return
    if (/^[1-5]$/.test(e.key)) {
      e.preventDefault()
      e.stopPropagation()
      rate(Number(e.key))
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      skip()
    } else if (e.key === 'Backspace') {
      e.preventDefault()
      undo()
    }
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e)
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <div className="mx-auto flex w-full max-w-xl flex-col gap-6 py-4 sm:py-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">Hızlı Puanla</h1>
          <p className="mt-1 text-sm text-text-subtle">Her puan önerilerini biraz daha isabetli yapar.</p>
        </div>
        {total > 0 && (
          <span className="shrink-0 font-mono text-sm text-text-muted">
            {Math.min(done + 1, total)}/{total}
          </span>
        )}
      </header>
      {total > 0 && (
        <div className="h-1 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(done / total) * 100}%` }} />
        </div>
      )}

      {current ? (
        <>
          <div className="relative">
            {/* The next card peeks from behind - there's more to come. */}
            {nextUp?.summary.posterPath && (
              <div className="absolute inset-x-8 -bottom-2 top-2 -z-10 overflow-hidden rounded-xl opacity-40">
                <img src={nextUp.summary.posterPath} alt="" className="h-full w-full object-cover blur-sm" />
              </div>
            )}
            <article
              key={current.summary.id}
              className={cn(
                'rate-card relative isolate flex flex-col items-center gap-4 overflow-hidden rounded-xl border border-border bg-surface p-5 text-center shadow-2xl shadow-black/40 transition-[transform,opacity] duration-200 sm:p-6',
                leaving === 'rate' && 'translate-y-[-14px] scale-95 opacity-0',
                leaving === 'skip' && 'translate-x-16 rotate-3 opacity-0',
              )}
            >
              {current.summary.backdropPath && (
                <img src={current.summary.backdropPath} alt="" aria-hidden="true" className="absolute inset-0 -z-10 h-full w-full scale-110 object-cover opacity-20 blur-2xl" />
              )}
              <div className="w-36 overflow-hidden rounded-lg shadow-2xl shadow-black/50 ring-1 ring-white/10 sm:w-44">
                <div className="aspect-2/3 bg-surface-2">
                  {current.summary.posterPath && <img src={current.summary.posterPath} alt="" className="h-full w-full object-cover" />}
                </div>
              </div>
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-text text-balance sm:text-2xl">{current.summary.title}</h2>
                <p className="mt-0.5 text-xs text-text-subtle">
                  {current.summary.mediaType === 'tv' ? 'Dizi' : 'Film'}
                  {current.summary.year && ` · ${current.summary.year}`} · {ago(current.watchedAt)}
                </p>
              </div>
              <TapStars key={current.summary.id} onRate={rate} />
            </article>
          </div>
          <div className="flex items-center justify-center gap-2">
            <Button variant="ghost" size="sm" onClick={undo} disabled={history.current.length === 0}>
              <Undo2 className="h-4 w-4" /> Geri al
            </Button>
            <Button variant="outline" size="sm" onClick={skip}>
              <SkipForward className="h-4 w-4" /> Hatırlamıyorum
            </Button>
          </div>
          <p className="hidden text-center text-[11px] text-text-subtle sm:block">Klavye: 1–5 puan · → geç · ⌫ geri al</p>
        </>
      ) : (
        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-surface p-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/12 text-accent">
            {rated > 0 ? <Sparkles className="h-7 w-7" /> : <Check className="h-7 w-7" />}
          </span>
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-text">{rated > 0 ? `${rated} yapım puanladın` : 'Puanlanacak bir şey kalmadı'}</h2>
            <p className="mt-1 text-sm text-text-muted">
              {rated > 0 ? 'Önerilerin ve uyum puanların artık daha isabetli.' : 'İzlediğin her şeye puan vermişsin.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link to={ROUTES.home}>Önerilerime bak</Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={ROUTES.statistics}>
                <Dna className="h-4 w-4" /> Sinema DNA&apos;m
              </Link>
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
