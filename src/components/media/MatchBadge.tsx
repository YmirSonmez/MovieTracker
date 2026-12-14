import { useEffect, useMemo, useRef, useState } from 'react'
import { ThumbsDown, ThumbsUp } from 'lucide-react'
import type { MediaDetail } from '@/types/media'
import { useTasteProfile } from '@/hooks/useRecommendations'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { matchFor } from '@/utils/match'
import { cn } from '@/utils/cn'

/** "%87 uyum" next to the TMDB rating - tap it to see why. Hidden for
 * titles already watched or rated (your own verdict beats a guess) and
 * while the library is too small to guess from. */
export function MatchBadge({ detail }: { detail: MediaDetail }) {
  const profile = useTasteProfile()
  const status = useLibraryStore((s) => s.entries[detail.id]?.status)
  const rated = useRatingsStore((s) => Boolean(s.ratings[detail.id]))
  const match = useMemo(() => matchFor(detail, profile), [detail, profile])
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', esc)
    }
  }, [open])

  if (!match || rated || status === 'completed' || status === 'dropped') return null
  const tone = match.percent >= 80 ? 'text-success' : match.percent >= 60 ? 'text-accent' : 'text-text-muted'

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        title="Sana ne kadar uygun?"
        className={cn(
          'flex items-center gap-1 rounded-full bg-black/35 px-2.5 py-0.5 font-mono text-sm font-semibold ring-1 ring-white/10 backdrop-blur-md transition-colors hover:bg-black/50',
          tone,
        )}
      >
        %{match.percent} <span className="font-sans text-xs font-medium opacity-80">uyum</span>
      </button>
      {open && (
        <div
          role="dialog"
          aria-label="Uyum puanı"
          className="spotlight-in absolute left-0 top-full z-30 mt-2 w-72 rounded-lg border border-border bg-surface/95 p-3 shadow-2xl shadow-black/40 backdrop-blur-xl"
        >
          <p className="text-xs font-semibold text-text">Sana %{match.percent} uygun</p>
          <p className="mt-0.5 text-[11px] text-text-subtle">Puanlarına, izlediklerine ve benzer izleyicilere göre.</p>
          {match.reasons.length > 0 && (
            <ul className="mt-2.5 flex flex-col gap-1.5">
              {match.reasons.map((r) => (
                <li key={r.text} className="flex items-start gap-2 text-xs text-text-muted">
                  {r.tone === 'up' ? (
                    <ThumbsUp className="mt-0.5 h-3 w-3 shrink-0 text-success" />
                  ) : (
                    <ThumbsDown className="mt-0.5 h-3 w-3 shrink-0 text-text-subtle" />
                  )}
                  {r.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
