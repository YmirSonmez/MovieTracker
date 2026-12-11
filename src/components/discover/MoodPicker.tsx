import type { MediaType } from '@/types/media'
import type { FilterState } from './filterTypes'
import { DEFAULT_FILTERS } from './filterTypes'

interface Mood {
  emoji: string
  label: string
  /** Genre per catalog: TMDB's movie and TV genre lists differ. */
  movie?: number
  tv?: number
  minRating: string
  sort?: FilterState['sort']
  tint: string
}

const MOODS: Mood[] = [
  { emoji: '😂', label: 'Kafa dağıtmalık', movie: 35, tv: 35, minRating: '6', tint: 'from-yellow-500/25' },
  { emoji: '😱', label: 'Nefes kesen', movie: 53, tv: 80, minRating: '6', tint: 'from-red-500/25' },
  { emoji: '🧩', label: 'Akıl oyunları', movie: 9648, tv: 9648, minRating: '7', tint: 'from-violet-500/25' },
  { emoji: '🚀', label: 'Başka dünyalar', movie: 878, tv: 10765, minRating: '6', tint: 'from-sky-500/25' },
  { emoji: '💥', label: 'Adrenalin', movie: 28, tv: 10759, minRating: '6', tint: 'from-orange-500/25' },
  { emoji: '💘', label: 'Romantik akşam', movie: 10749, minRating: '6', tint: 'from-pink-500/25' },
  { emoji: '🧸', label: 'Ailecek', movie: 16, tv: 16, minRating: '7', tint: 'from-emerald-500/25' },
  { emoji: '👻', label: 'Korkutan', movie: 27, minRating: '6', tint: 'from-slate-400/25' },
  { emoji: '🏆', label: 'Başyapıtlar', minRating: '8', sort: 'rating', tint: 'from-amber-400/30' },
]

/** One-tap filter presets for "I don't know what I want, but I know the
 * mood" - the fastest way into something new. */
export function MoodPicker({ lockedType, onPick }: { lockedType?: MediaType; onPick: (filters: FilterState) => void }) {
  const moods = MOODS.filter((m) => !lockedType || (m.movie === undefined && m.tv === undefined) || m[lockedType] !== undefined)

  function pick(m: Mood) {
    let type: FilterState['type'] = lockedType ?? 'all'
    let genre: number | undefined
    if (type === 'all') {
      if (m.movie !== undefined && m.movie === m.tv) genre = m.movie
      else if (m.movie !== undefined) {
        type = 'movie'
        genre = m.movie
      } else if (m.tv !== undefined) {
        type = 'tv'
        genre = m.tv
      }
    } else {
      genre = m[type]
    }
    onPick({ ...DEFAULT_FILTERS, type, genreId: genre !== undefined ? String(genre) : 'all', minRating: m.minRating, sort: m.sort ?? 'popularity' })
  }

  return (
    <section aria-label="Ruh haline göre" className="flex flex-col gap-3">
      <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Bugün nasıl bir şey?</h2>
      <div className="no-scrollbar rail-fade -mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {moods.map((m) => (
          <button
            key={m.label}
            type="button"
            onClick={() => pick(m)}
            className={`group flex w-32 shrink-0 snap-start flex-col items-start gap-3 rounded-md border border-border bg-gradient-to-br ${m.tint} to-surface p-3.5 text-left transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:shadow-lg hover:shadow-black/30`}
          >
            <span className="text-3xl transition-transform group-hover:scale-110" aria-hidden="true">
              {m.emoji}
            </span>
            <span className="text-sm font-semibold leading-tight text-text">{m.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
