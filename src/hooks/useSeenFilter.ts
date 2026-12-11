import { useCallback, useMemo } from 'react'
import { useLibraryStore } from '@/store/libraryStore'
import { useProfileStore } from '@/store/profileStore'
import { DEFAULT_SETTINGS } from '@/types/user'
import type { MediaSummary } from '@/types/media'
import type { EpisodeProgress } from '@/types/watch'

const progressCache = new WeakMap<EpisodeProgress[], Set<string>>()

/** Ids of shows with at least one watched episode - computed once per
 * progress array, so every card can ask cheaply. */
export function showsWithProgress(progress: EpisodeProgress[]): Set<string> {
  let set = progressCache.get(progress)
  if (!set) {
    set = new Set(progress.filter((p) => p.watched).map((p) => p.showId))
    progressCache.set(progress, set)
  }
  return set
}

/**
 * The ids of titles the user has already seen: finished, in progress or
 * dropped, with a watch record, or a show with at least one watched
 * episode - plus, if they chose so, their watchlist.
 */
export function useSeenIds(): Set<string> {
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const hideWatchlist = useProfileStore((s) => s.settings.hideWatchlistInDiscover ?? DEFAULT_SETTINGS.hideWatchlistInDiscover)

  return useMemo(() => {
    const ids = new Set<string>()
    for (const entry of Object.values(entries)) {
      if (entry.status === 'completed' || entry.status === 'watching' || entry.status === 'dropped') ids.add(entry.mediaId)
      else if (hideWatchlist && entry.status === 'planned') ids.add(entry.mediaId)
    }
    for (const record of watchRecords) ids.add(record.mediaId)
    for (const progress of episodeProgress) if (progress.watched) ids.add(progress.showId)
    return ids
  }, [entries, watchRecords, episodeProgress, hideWatchlist])
}

/** Whether discovery surfaces should hide already-seen titles. */
export function useHideSeen(): boolean {
  return useProfileStore((s) => s.settings.hideWatchedInDiscover ?? DEFAULT_SETTINGS.hideWatchedInDiscover ?? true)
}

/**
 * A filter for discovery surfaces (Discover, catalog lists, recommendations,
 * "similar" rails) that drops what the user has already seen, when the
 * setting is on. Library pages and search never use it: there the user is
 * looking for their own titles on purpose.
 */
export function useSeenFilter(): (items: MediaSummary[]) => MediaSummary[] {
  const hide = useHideSeen()
  const seen = useSeenIds()
  const dismissed = useDismissedIds()
  return useCallback(
    (items: MediaSummary[]) => {
      const hideSeen = hide && seen.size > 0
      if (!hideSeen && dismissed.size === 0) return items
      return items.filter((item) => !dismissed.has(item.id) && !(hideSeen && seen.has(item.id)))
    },
    [hide, seen, dismissed],
  )
}

const EMPTY: string[] = []

/** Titles the user said they're not interested in - hidden whatever the
 * "hide watched" setting says, because they asked for exactly that. */
export function useDismissedIds(): Set<string> {
  const ids = useProfileStore((s) => s.profile.dismissedIds ?? EMPTY)
  return useMemo(() => new Set(ids), [ids])
}
