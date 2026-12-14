import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, Download, Flame, Pause, Play, RotateCcw, Share2, Star, X } from 'lucide-react'
import { humanDuration, MONTH_NAMES, WEEKDAY_NAMES, type WrappedData } from '@/utils/wrapped'
import { renderShareCard } from '@/components/wrapped/shareCard'
import { cn } from '@/utils/cn'
import { toast } from '@/store/toastStore'
import type { MediaSummary } from '@/types/media'

interface Slide {
  id: string
  /** How long the slide stays before moving on by itself. */
  duration: number
  render: () => ReactNode
}

const d = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

function useReducedMotion(): boolean {
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  return reduced
}

/** Counts up to `to` once the slide shows (instantly with reduced motion). */
function CountUp({ to, duration = 1400, delay = 0 }: { to: number; duration?: number; delay?: number }) {
  const reduced = useReducedMotion()
  const [value, setValue] = useState(reduced ? to : 0)
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const start = performance.now() + delay
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      setValue(Math.round(to * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [to, duration, delay, reduced])
  return <>{value.toLocaleString('tr-TR')}</>
}

function Poster({ summary, className, style }: { summary: MediaSummary; className?: string; style?: CSSProperties }) {
  return (
    <div className={cn('overflow-hidden rounded-md bg-surface-2 shadow-2xl shadow-black/60 ring-1 ring-white/10', className)} style={style}>
      {summary.posterPath ? (
        <img src={summary.posterPath} alt={summary.title} className="h-full w-full object-cover" draggable={false} />
      ) : (
        <div className="flex h-full w-full items-center justify-center p-2 text-center text-xs font-semibold text-text-muted">{summary.title}</div>
      )}
    </div>
  )
}

function Eyebrow({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  return (
    <p className="wr-rise text-xs font-bold uppercase tracking-[0.22em] text-accent" style={d(delay)}>
      {children}
    </p>
  )
}

function Glow({ className }: { className: string }) {
  return <div aria-hidden="true" className={cn('wr-glow pointer-events-none absolute -z-10 rounded-full blur-3xl', className)} />
}

function buildSlides(data: WrappedData, displayName: string, outro: ReactNode): Slide[] {
  const slides: Slide[] = []
  const hours = Math.round(data.minutes / 60)

  // 1 - Intro over a drifting wall of the year's posters.
  slides.push({
    id: 'intro',
    duration: 5000,
    render: () => {
      const pool = data.posters.length > 0 ? data.posters : []
      const columns = [0, 1, 2, 3].map((c) => {
        const items: MediaSummary[] = []
        for (let i = 0; pool.length > 0 && i < 6; i++) items.push(pool[(c * 5 + i * 3) % pool.length])
        return items
      })
      return (
        <div className="relative flex h-full flex-col justify-end overflow-hidden p-7 pb-16">
          {pool.length > 0 && (
            <div aria-hidden="true" className="absolute inset-0 -z-10 flex -rotate-6 scale-125 gap-3 opacity-45">
              {columns.map((items, c) => (
                <div key={c} className="wr-drift flex flex-1 flex-col gap-3" style={{ '--dur': `${50 + c * 9}s`, marginTop: c % 2 ? '-30%' : 0 } as CSSProperties}>
                  {[...items, ...items].map((s, i) => (
                    <Poster key={`${s.id}-${i}`} summary={s} className="aspect-[2/3] w-full shrink-0" />
                  ))}
                </div>
              ))}
            </div>
          )}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/80 to-bg/20" />
          <Eyebrow>{displayName}</Eyebrow>
          <h2 className="wr-rise wr-gradient-text mt-2 font-mono text-[7.5rem] leading-none font-bold tracking-tighter" style={d(150)}>
            {data.year}
          </h2>
          <p className="wr-rise mt-4 text-2xl font-extrabold tracking-tight text-text text-balance" style={d(400)}>
            Perde kapanmadan önce, yılına bir bakalım.
          </p>
          <p className="wr-rise mt-3 text-sm text-text-muted" style={d(700)}>
            Dokun ve ilerle · basılı tut ve durdur
          </p>
        </div>
      )
    },
  })

  // 2 - Time.
  slides.push({
    id: 'time',
    duration: 6500,
    render: () => (
      <div className="relative flex h-full flex-col justify-center p-7">
        <Glow className="left-[-20%] top-[10%] h-80 w-80 bg-accent/40" />
        <Glow className="bottom-[5%] right-[-25%] h-72 w-72 bg-[var(--chart-series-2)]/35" />
        <Eyebrow>Bu yıl ekran başında</Eyebrow>
        <p className="wr-rise mt-3 font-mono text-[6.5rem] leading-[0.9] font-bold tracking-tighter text-text" style={d(150)}>
          <CountUp to={hours} delay={250} />
        </p>
        <p className="wr-rise text-3xl font-extrabold text-text" style={d(250)}>
          saat geçirdin.
        </p>
        <p className="wr-rise mt-8 text-lg text-text-muted text-balance" style={d(1300)}>
          Yani tam <span className="font-bold text-text">{humanDuration(data.minutes)}</span>.
        </p>
        <p className="wr-rise mt-2 text-lg text-text-muted text-balance" style={d(1800)}>
          <span className="font-bold text-text">{data.activeDays}</span> farklı günde, izlediğin günlerde ortalama{' '}
          <span className="font-bold text-text">{Math.round(data.minutes / Math.max(1, data.activeDays))} dakika</span>.
        </p>
      </div>
    ),
  })

  // 3 - Counts, with a wall of what was watched.
  slides.push({
    id: 'count',
    duration: 6500,
    render: () => {
      const wall = data.posters.slice(0, 12)
      return (
        <div className="relative flex h-full flex-col p-7 pt-20">
          <Eyebrow>Sayılarla {data.year}</Eyebrow>
          <div className="mt-4 flex flex-col gap-1">
            <Line delay={150} value={data.movies} label="film" />
            <Line delay={350} value={data.episodes} label="bölüm" />
            <Line delay={550} value={data.shows} label="dizi" />
          </div>
          {data.rewatches > 0 && (
            <p className="wr-rise mt-3 text-sm text-text-muted" style={d(900)}>
              {data.rewatches} tanesi tekrar izleme. İyi film eskimez.
            </p>
          )}
          {wall.length > 0 && (
            <div className="mt-auto grid grid-cols-4 gap-2 pt-6">
              {wall.map((s, i) => (
                <Poster key={s.id} summary={s} className="wr-pop aspect-[2/3]" style={{ ...d(900 + i * 70), '--r': `${(i % 3) - 1}deg` } as CSSProperties} />
              ))}
            </div>
          )}
        </div>
      )
    },
  })

  // 4 - Bookends and the busiest day.
  if (data.first && data.latest && data.first.id !== data.latest.id) {
    const first = data.first
    const latest = data.latest
    slides.push({
      id: 'bookends',
      duration: 6500,
      render: () => (
        <div className="relative flex h-full flex-col justify-center gap-8 p-7">
          <Glow className="right-[-20%] top-[20%] h-72 w-72 bg-accent/30" />
          <div className="flex items-end gap-4">
            <Poster summary={first} className="wr-pop aspect-[2/3] w-28 shrink-0" style={{ ...d(100), '--r': '-4deg' } as CSSProperties} />
            <div className="wr-rise min-w-0 pb-2" style={d(300)}>
              <p className="text-sm text-text-muted">Yılı şununla açtın</p>
              <p className="mt-1 line-clamp-2 text-xl font-extrabold text-text">{first.title}</p>
            </div>
          </div>
          <div className="flex flex-row-reverse items-end gap-4 text-right">
            <Poster summary={latest} className="wr-pop aspect-[2/3] w-28 shrink-0" style={{ ...d(900), '--r': '4deg' } as CSSProperties} />
            <div className="wr-rise min-w-0 pb-2" style={d(1100)}>
              <p className="text-sm text-text-muted">…ve şimdilik bununla kapatıyorsun</p>
              <p className="mt-1 line-clamp-2 text-xl font-extrabold text-text">{latest.title}</p>
            </div>
          </div>
          {data.busiestDay && data.busiestDay.count > 1 && (
            <p className="wr-rise rounded-md bg-white/5 p-4 text-sm text-text-muted ring-1 ring-white/10" style={d(1800)}>
              En dolu günün <span className="font-bold text-text">{data.busiestDay.date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })}</span>:{' '}
              tek günde <span className="font-bold text-accent">{data.busiestDay.count} izleme</span>.
            </p>
          )}
        </div>
      ),
    })
  }

  // 5 - Genres.
  if (data.topGenres.length > 0) {
    const [top, ...rest] = data.topGenres
    slides.push({
      id: 'genre',
      duration: 6500,
      render: () => (
        <div className="relative flex h-full flex-col justify-center p-7">
          <Glow className="left-[10%] top-[15%] h-96 w-96 bg-[var(--chart-series-2)]/30" />
          <Eyebrow>Kalbin en çok şunun için attı</Eyebrow>
          <h2 className="wr-rise wr-gradient-text mt-3 text-6xl leading-[1.02] font-extrabold tracking-tight text-balance" style={d(200)}>
            {top.name}
          </h2>
          <div className="mt-10 flex flex-col gap-4">
            {[top, ...rest].map((g, i) => (
              <div key={g.id} className="wr-rise" style={d(700 + i * 200)}>
                <div className="mb-1.5 flex items-baseline justify-between text-sm">
                  <span className={cn('font-semibold', i === 0 ? 'text-text' : 'text-text-muted')}>{g.name}</span>
                  <span className="font-mono text-text-muted">%{g.percent}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/8">
                  <div
                    className={cn('wr-grow-x h-full rounded-full', i === 0 ? 'bg-accent' : 'bg-white/35')}
                    style={{ ...d(900 + i * 200), width: `${Math.max(6, g.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    })
  }

  // 6 - The binge.
  if (data.binged && data.binged.count >= 3) {
    const { summary, count } = data.binged
    slides.push({
      id: 'binge',
      duration: 6500,
      render: () => (
        <div className="relative flex h-full flex-col justify-end overflow-hidden p-7 pb-14">
          {(summary.backdropPath || summary.posterPath) && (
            <img
              src={summary.backdropPath ?? summary.posterPath!}
              alt=""
              aria-hidden="true"
              className="wr-kenburns absolute inset-0 -z-10 h-full w-full object-cover opacity-70"
              draggable={false}
            />
          )}
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-t from-bg via-bg/70 to-bg/10" />
          <Eyebrow>Bir solukta</Eyebrow>
          <h2 className="wr-rise mt-2 text-5xl leading-[1.02] font-extrabold tracking-tight text-text text-balance" style={d(200)}>
            {summary.title}
          </h2>
          <p className="wr-rise mt-5 flex items-baseline gap-3" style={d(600)}>
            <span className="font-mono text-7xl font-bold text-accent">
              <CountUp to={count} delay={700} duration={1100} />
            </span>
            <span className="text-2xl font-bold text-text">bölüm</span>
          </p>
          <p className="wr-rise mt-3 text-base text-text-muted" style={d(1500)}>
            Yılın dizisi buydu. “Bir bölüm daha” dediğin her gece için.
          </p>
        </div>
      ),
    })
  }

  // 7 - Rhythm through the year.
  if (data.busiestMonth !== null) {
    const busiest = data.busiestMonth
    const max = Math.max(...data.months, 1)
    slides.push({
      id: 'rhythm',
      duration: 7000,
      render: () => (
        <div className="relative flex h-full flex-col justify-center p-7">
          <Eyebrow>Yılın ritmi</Eyebrow>
          <h2 className="wr-rise mt-3 text-4xl leading-tight font-extrabold tracking-tight text-text text-balance" style={d(200)}>
            <span className="text-accent">{MONTH_NAMES[busiest]}</span> senin ayındı.
          </h2>
          <div className="mt-8 flex h-44 items-end gap-1.5">
            {data.months.map((n, i) => (
              <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <div
                  className={cn('wr-grow-y w-full rounded-t-[5px]', i === busiest ? 'bg-accent' : n > 0 ? 'bg-white/30' : 'bg-white/8')}
                  style={{ ...d(500 + i * 60), height: `${Math.max(4, (n / max) * 100)}%` }}
                />
                <span className={cn('text-[9px] font-semibold', i === busiest ? 'text-accent' : 'text-text-subtle')}>{MONTH_NAMES[i].slice(0, 3)}</span>
              </div>
            ))}
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3">
            {data.busiestWeekday !== null && (
              <div className="wr-rise rounded-md bg-white/5 p-4 ring-1 ring-white/10" style={d(1500)}>
                <p className="text-xs text-text-muted">Favori günün</p>
                <p className="mt-1 text-xl font-extrabold text-text">{WEEKDAY_NAMES[data.busiestWeekday]}</p>
              </div>
            )}
            {data.longestStreak >= 2 && (
              <div className="wr-rise rounded-md bg-white/5 p-4 ring-1 ring-white/10" style={d(1700)}>
                <p className="flex items-center gap-1 text-xs text-text-muted">
                  <Flame className="h-3.5 w-3.5 text-orange-400" fill="currentColor" /> En uzun serin
                </p>
                <p className="mt-1 text-xl font-extrabold text-text">{data.longestStreak} gün</p>
              </div>
            )}
          </div>
        </div>
      ),
    })
  }

  // 8 - Best of the year.
  if (data.topRated.length > 0) {
    const [winner, ...others] = data.topRated
    slides.push({
      id: 'top',
      duration: 8000,
      render: () => (
        <div className="relative flex h-full flex-col justify-center p-7">
          <Glow className="left-[20%] top-[5%] h-80 w-80 bg-accent/35" />
          <Eyebrow>Yılın en iyileri</Eyebrow>
          <div className="mt-5 flex items-end gap-4">
            <Poster summary={winner.summary} className="wr-pop aspect-[2/3] w-32 shrink-0 ring-2 ring-accent/60" style={d(200)} />
            <div className="wr-rise min-w-0 pb-1" style={d(500)}>
              <p className="font-mono text-sm font-bold text-accent">#1</p>
              <p className="line-clamp-3 text-2xl leading-tight font-extrabold text-text">{winner.summary.title}</p>
              <Stars value={winner.rating} />
            </div>
          </div>
          {others.length > 0 && (
            <ol className="mt-7 flex flex-col gap-2.5">
              {others.map((r, i) => (
                <li key={r.summary.id} className="wr-rise flex items-center gap-3" style={d(1000 + i * 180)}>
                  <span className="w-6 font-mono text-sm font-bold text-text-subtle">#{i + 2}</span>
                  <Poster summary={r.summary} className="aspect-[2/3] w-10 shrink-0 rounded-sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold text-text">{r.summary.title}</span>
                  <span className="flex items-center gap-1 font-mono text-sm text-accent">
                    <Star className="h-3.5 w-3.5" fill="currentColor" />
                    {r.rating.toLocaleString('tr-TR')}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      ),
    })
  }

  // 9 - Persona.
  slides.push({
    id: 'persona',
    duration: 7000,
    render: () => (
      <div className="relative flex h-full flex-col items-center justify-center p-8 text-center">
        <Glow className="left-1/2 top-[22%] h-72 w-72 -translate-x-1/2 bg-accent/45" />
        <Eyebrow>İzleyici tipin</Eyebrow>
        <div className="wr-pop mt-6 text-[7rem] leading-none drop-shadow-[0_10px_40px_rgba(240,169,58,0.45)]" style={d(300)} aria-hidden="true">
          {data.persona.emoji}
        </div>
        <h2 className="wr-rise wr-gradient-text mt-6 text-5xl leading-[1.05] font-extrabold tracking-tight text-balance" style={d(800)}>
          {data.persona.title}
        </h2>
        <p className="wr-rise mt-4 max-w-xs text-base text-text-muted text-balance" style={d(1200)}>
          {data.persona.description}
        </p>
      </div>
    ),
  })

  // 10 - Share.
  slides.push({ id: 'outro', duration: 0, render: () => outro })
  return slides
}

function Line({ value, label, delay }: { value: number; label: string; delay: number }) {
  return (
    <p className="wr-rise flex items-baseline gap-3" style={d(delay)}>
      <span className="font-mono text-6xl font-bold tracking-tighter text-text">
        <CountUp to={value} delay={delay + 100} />
      </span>
      <span className="text-2xl font-bold text-text-muted">{label}</span>
    </p>
  )
}

function Stars({ value }: { value: number }) {
  return (
    <span className="mt-1.5 flex items-center gap-0.5 text-accent" aria-label={`${value} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} className="h-4 w-4" fill={value >= n ? 'currentColor' : value >= n - 0.5 ? 'url(#wr-half)' : 'none'} />
      ))}
      <svg width="0" height="0" aria-hidden="true" className="absolute">
        <defs>
          <linearGradient id="wr-half">
            <stop offset="50%" stopColor="currentColor" />
            <stop offset="50%" stopColor="transparent" />
          </linearGradient>
        </defs>
      </svg>
    </span>
  )
}

function Outro({ data, displayName, onReplay, onClose }: { data: WrappedData; displayName: string; onReplay: () => void; onClose: () => void }) {
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null)
  const [failed, setFailed] = useState(false)
  const fileName = `movie-tracker-${data.year}-ozet.png`

  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    renderShareCard(data, displayName).then(
      (blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setCard({ blob, url })
      },
      () => !cancelled && setFailed(true),
    )
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [data, displayName])

  const file = useMemo(() => (card ? new File([card.blob], fileName, { type: 'image/png' }) : null), [card, fileName])
  const canShare = Boolean(file && navigator.canShare?.({ files: [file] }))

  async function share() {
    if (!file) return
    try {
      await navigator.share({ files: [file], title: `${data.year} özetim` })
    } catch (error) {
      if ((error as Error).name !== 'AbortError') download()
    }
  }

  function download() {
    if (!card) return
    const a = document.createElement('a')
    a.href = card.url
    a.download = fileName
    a.click()
    toast({ title: 'Özet kartın indirildi', variant: 'success' })
  }

  return (
    <div className="relative flex h-full flex-col items-center p-6 pt-16 text-center">
      <Glow className="left-1/2 top-[30%] h-80 w-80 -translate-x-1/2 bg-accent/25" />
      <h2 className="wr-rise text-3xl font-extrabold tracking-tight text-text">
        {data.year} buydu<span className="text-accent">.</span>
      </h2>
      <p className="wr-rise mt-1 text-sm text-text-muted" style={d(150)}>
        Gelecek yıl daha güzel hikâyelere.
      </p>
      <div className="wr-pop mt-5 flex min-h-0 w-full flex-1 items-center justify-center" style={d(300)}>
        {card ? (
          <img src={card.url} alt={`${data.year} özet kartı`} className="max-h-full max-w-[72%] rounded-md shadow-2xl shadow-black/70 ring-1 ring-white/10" />
        ) : failed ? (
          <p className="text-sm text-text-subtle">Kart oluşturulamadı.</p>
        ) : (
          <div className="aspect-[9/16] h-full max-h-full animate-pulse rounded-md bg-white/5" />
        )}
      </div>
      <div className="wr-rise relative z-10 mt-5 flex w-full flex-col gap-2" style={d(500)} data-wr-control>
        {canShare ? (
          <button type="button" onClick={share} className="flex h-12 items-center justify-center gap-2 rounded-full bg-accent font-semibold text-accent-foreground active:scale-[0.98]">
            <Share2 className="h-4 w-4" /> Paylaş
          </button>
        ) : (
          <button
            type="button"
            onClick={download}
            disabled={!card}
            className="flex h-12 items-center justify-center gap-2 rounded-full bg-accent font-semibold text-accent-foreground active:scale-[0.98] disabled:opacity-50"
          >
            <Download className="h-4 w-4" /> Kartı indir
          </button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onReplay} className="flex h-11 items-center justify-center gap-2 rounded-full bg-white/8 text-sm font-semibold text-text hover:bg-white/12">
            <RotateCcw className="h-4 w-4" /> Baştan
          </button>
          <button type="button" onClick={onClose} className="flex h-11 items-center justify-center gap-2 rounded-full bg-white/8 text-sm font-semibold text-text hover:bg-white/12">
            <X className="h-4 w-4" /> Kapat
          </button>
        </div>
      </div>
    </div>
  )
}

/** How long a press must last to count as "hold to pause" rather than a tap. */
const HOLD_MS = 220

/**
 * The year-end story: full-screen, tap-through slides that advance on
 * their own (like a stories reel), ending on a shareable image card.
 * Rendered in a portal on body so no page transform can offset it.
 */
export function WrappedStory({ data, displayName, onClose }: { data: WrappedData; displayName: string; onClose: () => void }) {
  const [index, setIndex] = useState(0)
  const [held, setHeld] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [run, setRun] = useState(0)
  const reduced = useReducedMotion()
  const press = useRef<{ at: number; x: number } | null>(null)
  const holdTimer = useRef<ReturnType<typeof setTimeout>>()

  const replay = useCallback(() => {
    setIndex(0)
    setRun((r) => r + 1)
  }, [])
  const slides = useMemo(
    () => buildSlides(data, displayName, <Outro data={data} displayName={displayName} onReplay={replay} onClose={onClose} />),
    [data, displayName, replay, onClose],
  )
  const slide = slides[index]
  const last = index === slides.length - 1
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, slides.length - 1)), [slides.length])
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), [])
  const paused = held || userPaused

  useEffect(() => {
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [])

  // Capture phase on window: runs before (and stops) the app's own
  // single-letter shortcuts while the story is open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const handled = ['ArrowRight', 'ArrowLeft', 'Escape', ' '].includes(e.key) || /^[a-z?/]$/i.test(e.key)
      if (!handled || e.metaKey || e.ctrlKey) return
      e.stopPropagation()
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') onClose()
      else if (e.key === ' ') {
        if ((e.target as HTMLElement | null)?.tagName === 'BUTTON') return
        e.preventDefault()
        setUserPaused((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [next, prev, onClose])

  // Pause while the tab is hidden.
  useEffect(() => {
    const onVisibility = () => setHeld(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  function onPointerDown(e: React.PointerEvent) {
    if ((e.target as HTMLElement).closest('[data-wr-control]')) return
    press.current = { at: performance.now(), x: e.clientX }
    holdTimer.current = setTimeout(() => setHeld(true), HOLD_MS)
  }
  function onPointerUp(e: React.PointerEvent) {
    clearTimeout(holdTimer.current)
    const start = press.current
    press.current = null
    if (held && !document.hidden) setHeld(false)
    if (!start || performance.now() - start.at >= HOLD_MS) return
    const rect = e.currentTarget.getBoundingClientRect()
    if (e.clientX - rect.left < rect.width * 0.3) prev()
    else next()
  }

  return createPortal(
    <div
      data-theme="dark"
      role="dialog"
      aria-modal="true"
      aria-label={`${data.year} özetin`}
      className="wr-root fixed inset-0 z-[80] flex items-center justify-center bg-black/95 text-text backdrop-blur-xl [animation:fade-in_240ms_ease-out]"
    >
      <button
        type="button"
        onClick={prev}
        disabled={index === 0}
        aria-label="Önceki"
        className="mr-6 hidden h-11 w-11 items-center justify-center rounded-full bg-white/8 text-text transition-opacity hover:bg-white/15 disabled:opacity-0 sm:flex"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>

      <div
        className="relative isolate h-dvh w-full touch-none overflow-hidden bg-bg select-none sm:h-[min(94dvh,880px)] sm:w-auto sm:aspect-[9/16] sm:rounded-lg sm:shadow-2xl sm:shadow-black sm:ring-1 sm:ring-white/10"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          clearTimeout(holdTimer.current)
          setHeld(false)
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <div key={`${run}-${slide.id}`} className="absolute inset-0 [animation:fade-in_320ms_ease-out]" aria-live="polite">
          {slide.render()}
        </div>

        {/* Progress + controls */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 bg-gradient-to-b from-black/50 to-transparent px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-6">
          <div className="flex gap-1">
            {slides.map((s, i) => (
              <div key={s.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
                {i < index || (i === index && (last || reduced)) ? (
                  <div className="h-full w-full bg-white" />
                ) : i === index ? (
                  <div
                    key={run}
                    className="wr-progress h-full w-full bg-white"
                    style={{ '--dur': `${s.duration}ms`, animationPlayState: paused ? 'paused' : 'running' } as CSSProperties}
                    onAnimationEnd={next}
                  />
                ) : null}
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-white/80">
              {data.year} özetin <span className="text-white/45">· {index + 1}/{slides.length}</span>
            </p>
            <div className="pointer-events-auto flex gap-1" data-wr-control>
              {!last && !reduced && (
                <button
                  type="button"
                  onClick={() => setUserPaused((p) => !p)}
                  aria-label={paused ? 'Devam et' : 'Duraklat'}
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 hover:bg-white/10"
                >
                  {paused ? <Play className="h-4 w-4" fill="currentColor" /> : <Pause className="h-4 w-4" fill="currentColor" />}
                </button>
              )}
              <button type="button" onClick={onClose} aria-label="Kapat" className="flex h-9 w-9 items-center justify-center rounded-full text-white/85 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={next}
        disabled={last}
        aria-label="Sonraki"
        className="ml-6 hidden h-11 w-11 items-center justify-center rounded-full bg-white/8 text-text transition-opacity hover:bg-white/15 disabled:opacity-0 sm:flex"
      >
        <ChevronRight className="h-5 w-5" />
      </button>
    </div>,
    document.body,
  )
}
