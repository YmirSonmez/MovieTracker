import { CalendarClock, Check, ChevronsDown } from 'lucide-react'
import { Button, StarRating } from '@/components/ui'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { cn } from '@/utils/cn'
import type { Episode } from '@/types/media'

interface EpisodeRowProps {
  episode: Episode
  highlighted?: boolean
  /** The first unwatched episode - gets a "Sıradaki" tag. */
  isNext?: boolean
  /** Marks every earlier unwatched episode, and this one, as watched. */
  onWatchedUpToHere?: () => void
  rowRef?: (el: HTMLDivElement | null) => void
}

const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' })

export function EpisodeRow({ episode, highlighted, isNext, onWatchedUpToHere, rowRef }: EpisodeRowProps) {
  const watched = useLibraryStore((s) => s.isEpisodeWatched(episode.showId, episode.seasonNumber, episode.episodeNumber))
  const rating = useRatingsStore((s) => s.ratings[episode.id]?.value ?? 0)
  const unaired = Boolean(episode.airDate && new Date(episode.airDate) > new Date())

  return (
    <div
      ref={rowRef}
      className={cn(
        'group flex gap-3 rounded-md border border-transparent p-3 transition-colors hover:bg-surface/60',
        highlighted && 'border-accent bg-accent/5',
        unaired && 'opacity-60',
      )}
    >
      <button
        type="button"
        disabled={unaired}
        onClick={() => {
          if (watched) {
            useLibraryStore.getState().markEpisodeUnwatched(episode.showId, episode.seasonNumber, episode.episodeNumber)
          } else {
            useLibraryStore
              .getState()
              .markEpisodeWatched(episode.showId, episode.seasonNumber, episode.episodeNumber, undefined, episode.runtime ?? undefined)
          }
        }}
        aria-label={watched ? 'İzlenmedi olarak işaretle' : 'İzlendi olarak işaretle'}
        className={cn(
          'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-all active:scale-90 disabled:cursor-not-allowed',
          watched
            ? 'border-accent bg-accent text-accent-foreground shadow-md shadow-accent/30'
            : 'border-border text-transparent hover:border-accent/60 hover:text-accent/60',
        )}
      >
        <Check className="h-4 w-4" strokeWidth={2.5} />
      </button>

      {episode.stillPath && (
        <div className="relative hidden aspect-video w-36 shrink-0 overflow-hidden rounded-sm bg-surface-2 sm:block">
          <img src={episode.stillPath} alt="" loading="lazy" decoding="async" className={cn('h-full w-full object-cover', watched && 'opacity-60 saturate-50')} />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-mono text-xs text-text-subtle">E{String(episode.episodeNumber).padStart(2, '0')}</span>
          <h4 className={cn('text-sm font-medium', watched ? 'text-text-muted' : 'text-text')}>{episode.name}</h4>
          {isNext && !watched && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-accent-foreground">Sıradaki</span>}
          {unaired && episode.airDate && (
            <span className="flex items-center gap-1 rounded-full bg-info/15 px-2 py-0.5 text-[10px] font-semibold text-info">
              <CalendarClock className="h-3 w-3" /> {dateFmt.format(new Date(episode.airDate))}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-xs text-text-subtle">
          {!unaired && episode.airDate && dateFmt.format(new Date(episode.airDate))}
          {episode.runtime && `${!unaired && episode.airDate ? ' · ' : ''}${episode.runtime} dk`}
        </p>
        {episode.overview && <p className="mt-1 line-clamp-2 text-xs text-text-muted">{episode.overview}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          {!unaired && (
            <StarRating
              size="sm"
              value={rating}
              onChange={(value) => useRatingsStore.getState().setRating(episode.id, 'tv', value)}
              label={`${episode.name} puanı`}
            />
          )}
          {!watched && !unaired && onWatchedUpToHere && (
            <button
              type="button"
              onClick={onWatchedUpToHere}
              className="flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium text-text-subtle opacity-100 transition-all hover:bg-surface-2 hover:text-accent lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
            >
              <ChevronsDown className="h-3.5 w-3.5" /> Buraya kadar izledim
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export function SeasonBulkActions({ onMarkSeasonWatched }: { onMarkSeasonWatched: () => void }) {
  return (
    <Button variant="outline" size="sm" onClick={onMarkSeasonWatched}>
      <Check className="h-3.5 w-3.5" /> Sezonu izledim olarak işaretle
    </Button>
  )
}
