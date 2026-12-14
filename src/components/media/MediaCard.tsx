import { memo } from 'react'
import { Bookmark, Check, EyeOff, Heart, Play, Star } from 'lucide-react'
import type { ReactNode } from 'react'
import type { MediaSummary } from '@/types/media'
import { useLibraryStore } from '@/store/libraryStore'
import { useLibraryActions } from '@/hooks/useLibraryActions'
import { showsWithProgress } from '@/hooks/useSeenFilter'
import { DetailLink } from './DetailLink'
import { cn } from '@/utils/cn'
import { useTilt } from '@/hooks/useTilt'
import { ambientColorOf } from '@/utils/ambientColor'

/** On first hover, the card's glow takes the poster's own color. */
function tintGlow(el: HTMLElement) {
  const src = el.querySelector('img')?.getAttribute('src')
  if (!src || el.style.getPropertyValue('--card-glow')) return
  void ambientColorOf(src).then((color) => {
    if (color) el.style.setProperty('--card-glow', color.replace('58%)', '50% / 0.55)'))
  })
}

interface MediaCardProps {
  summary: MediaSummary
  subtitle?: ReactNode
  className?: string
  showQuickActions?: boolean
}

/** Solid translucent circles rather than backdrop-blur: a grid has three of
 * these per card (~500 on Discover), and every backdrop filter is its own
 * layer the GPU re-composites on each scroll frame. */
const QUICK_ACTION = 'flex h-9 w-9 items-center justify-center rounded-full transition-colors lg:h-8 lg:w-8'

/** Cards are at most ~200px wide (400 device px on a 2x screen): TMDB's
 * w342 poster is plenty and about half the bytes of the w500 the catalog
 * data carries. */
function cardPoster(url: string): string {
  return url.replace('/t/p/w500/', '/t/p/w342/')
}

/** Memoized: grids and rails hold dozens of these, and each subscribes to
 * its own library entry - a parent re-render shouldn't redo them all. */
export const MediaCard = memo(function MediaCard({ summary, subtitle, className, showQuickActions = true }: MediaCardProps) {
  const entry = useLibraryStore((s) => s.entries[summary.id])
  // A show counts as in progress once any episode is watched, even before
  // its status catches up (that only happens on its detail page).
  const hasEpisodeProgress = useLibraryStore((s) => summary.mediaType === 'tv' && showsWithProgress(s.episodeProgress).has(summary.id))
  const inProgress = entry?.status === 'watching' || (hasEpisodeProgress && entry?.status !== 'completed' && entry?.status !== 'dropped')
  const { toggleFavorite, addToWatchlist, markWatched, dismiss } = useLibraryActions()
  const tilt = useTilt(7, tintGlow)

  return (
    <div className={cn('group flex w-full flex-col gap-2', className)}>
      <div className="tilt" {...tilt}>
      <DetailLink
        mediaId={summary.id}
        mediaType={summary.mediaType}
        className="relative block overflow-hidden rounded-md bg-surface-2 ring-1 ring-white/5 transition-[transform,box-shadow] duration-300 ease-out group-hover:-translate-y-1 group-hover:shadow-[0_22px_48px_-12px_var(--card-glow,rgba(0,0,0,0.55))] group-hover:ring-white/15"
      >
        <span aria-hidden="true" className="tilt-glare z-10" />
        <div className="aspect-2/3 w-full">
          {summary.posterPath ? (
            <img
              src={cardPoster(summary.posterPath)}
              alt=""
              loading="lazy"
              decoding="async"
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-text-subtle">{summary.title}</div>
          )}
        </div>

        {entry?.status === 'completed' && (
          <span className="absolute left-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-success text-white shadow" title="İzlendi">
            <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        )}
        {inProgress && (
          <span
            className="absolute left-2 top-2 flex h-6 items-center gap-1 rounded-full bg-info pl-1.5 pr-2 text-[10px] font-semibold text-white shadow"
            title="Devam ediyor"
          >
            <Play className="h-3 w-3" fill="currentColor" /> Devam ediyor
          </span>
        )}

        {showQuickActions && !entry && !hasEpisodeProgress && (
          <button
            type="button"
            aria-label="İlgilenmiyorum"
            title="İlgilenmiyorum - bir daha önerme"
            onClick={(e) => {
              e.preventDefault()
              dismiss(summary)
            }}
            className="absolute right-2 top-2 hidden h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white/85 opacity-0 backdrop-blur transition-opacity duration-200 hover:bg-black/75 hover:text-white focus-visible:opacity-100 group-hover:opacity-100 lg:flex"
          >
            <EyeOff className="h-3.5 w-3.5" />
          </button>
        )}
        {showQuickActions && (
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-end gap-1.5 bg-gradient-to-t from-black/80 to-transparent p-2 opacity-100 transition-opacity duration-200 lg:opacity-0 lg:group-hover:opacity-100">
            <button
              type="button"
              aria-label={entry?.isFavorite ? 'Favorilerden çıkar' : 'Favorilere ekle'}
              onClick={(e) => {
                e.preventDefault()
                toggleFavorite(summary)
              }}
              className={cn(
                QUICK_ACTION,
                entry?.isFavorite ? 'bg-accent text-accent-foreground' : 'bg-black/45 text-white hover:bg-black/65',
              )}
            >
              <Heart className="h-4 w-4" fill={entry?.isFavorite ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              aria-label="İzleme listesine ekle"
              onClick={(e) => {
                e.preventDefault()
                addToWatchlist(summary)
              }}
              className={cn(
                QUICK_ACTION,
                entry?.status === 'planned' ? 'bg-accent text-accent-foreground' : 'bg-black/45 text-white hover:bg-black/65',
              )}
            >
              <Bookmark className="h-4 w-4" fill={entry?.status === 'planned' ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              aria-label="İzlendi olarak işaretle"
              onClick={(e) => {
                e.preventDefault()
                markWatched(summary)
              }}
              className={cn(
                QUICK_ACTION,
                entry?.status === 'completed' ? 'bg-accent text-accent-foreground' : 'bg-black/45 text-white hover:bg-black/65',
              )}
            >
              <Check className="h-4 w-4" />
            </button>
          </div>
        )}
      </DetailLink>
      </div>

      <DetailLink mediaId={summary.id} mediaType={summary.mediaType} className="flex flex-col gap-0.5">
        <h3 className="truncate text-sm font-semibold text-text transition-colors group-hover:text-accent">{summary.title}</h3>
        {subtitle ?? (
          <div className="flex items-center gap-1.5 text-xs text-text-subtle">
            <span>{summary.year ?? '—'}</span>
            {summary.voteAverage != null && summary.voteAverage > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <Star className="h-3 w-3 text-accent" fill="currentColor" />
                <span className="font-mono">{summary.voteAverage.toFixed(1)}</span>
              </>
            )}
          </div>
        )}
      </DetailLink>
    </div>
  )
})
