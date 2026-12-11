import { useEffect, useState } from 'react'
import { Star, X } from 'lucide-react'
import { useRatePromptStore } from '@/store/ratePromptStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { DetailLink } from '@/components/media/DetailLink'
import { cn } from '@/utils/cn'

const LABELS = ['', 'Berbat', 'Vasat', 'İdare eder', 'Güzel', 'Muhteşem']

/**
 * A small floating card that asks for a star rating right after a title is
 * marked watched - the moment the opinion is freshest. Disappears on its
 * own after a while, and never blocks anything.
 */
export function RatePrompt() {
  const pending = useRatePromptStore((s) => s.pending)
  const dismiss = useRatePromptStore((s) => s.dismiss)
  const [hover, setHover] = useState(0)
  const [chosen, setChosen] = useState(0)
  const [paused, setPaused] = useState(false)

  useEffect(() => {
    setHover(0)
    setChosen(0)
  }, [pending?.id])

  useEffect(() => {
    if (!pending || paused) return
    const t = setTimeout(dismiss, chosen ? 1600 : 12000)
    return () => clearTimeout(t)
  }, [pending, paused, chosen, dismiss])

  if (!pending) return null
  const shown = hover || chosen

  function rate(value: number) {
    if (!pending) return
    setChosen(value)
    void useRatingsStore.getState().setRating(pending.id, pending.mediaType, value)
  }

  return (
    <div
      role="dialog"
      aria-label={`${pending.title} nasıldı?`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      className="rise-in fixed inset-x-3 top-[calc(4.75rem+env(safe-area-inset-top))] z-40 mx-auto flex max-w-sm items-center gap-3 rounded-md border border-border bg-surface/95 p-3 pr-2 shadow-2xl shadow-black/50 backdrop-blur-xl lg:top-auto lg:bottom-6 lg:left-72 lg:right-auto lg:mx-0"
    >
      <DetailLink mediaId={pending.id} mediaType={pending.mediaType} onClick={dismiss} className="h-16 w-11 shrink-0 overflow-hidden rounded-sm bg-surface-2">
        {pending.posterPath && <img src={pending.posterPath} alt="" className="h-full w-full object-cover" />}
      </DetailLink>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs text-text-subtle">{pending.title}</p>
        <p className="text-sm font-semibold text-text">{chosen ? 'Teşekkürler!' : 'Nasıldı?'}</p>
        <div className="mt-1 flex items-center gap-2">
          <div className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                aria-label={`${n} yıldız`}
                onMouseEnter={() => setHover(n)}
                onClick={() => rate(n)}
                className="p-0.5 transition-transform hover:scale-110 active:scale-95"
              >
                <Star className={cn('h-6 w-6 transition-colors', n <= shown ? 'text-accent' : 'text-border')} fill={n <= shown ? 'currentColor' : 'none'} strokeWidth={1.5} />
              </button>
            ))}
          </div>
          <span className="truncate text-xs text-text-muted">{LABELS[shown]}</span>
        </div>
      </div>
      <button type="button" aria-label="Kapat" onClick={dismiss} className="self-start rounded-full p-1.5 text-text-subtle hover:bg-surface-2 hover:text-text">
        <X className="h-4 w-4" />
      </button>
    </div>
  )
}
