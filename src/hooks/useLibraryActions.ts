import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useProfileStore } from '@/store/profileStore'
import { toast } from '@/store/toastStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useRatePromptStore } from '@/store/ratePromptStore'
import type { MediaSummary } from '@/types/media'

/**
 * Shared "act on a title from anywhere" helpers: cards, detail pages, and
 * search results all route through these instead of calling the store
 * directly, so the media-cache write and the confirmation toast never get
 * forgotten in one call site.
 *
 * Nothing here awaits a disk write: store actions update the screen
 * synchronously and save in the background (see store/persist.ts), so the
 * change and its toast land on the same frame as the tap.
 */
export function useLibraryActions() {
  function toggleFavorite(summary: MediaSummary) {
    void useMediaCacheStore.getState().cache([summary])
    const wasFavorite = Boolean(useLibraryStore.getState().entries[summary.id]?.isFavorite)
    void useLibraryStore.getState().toggleFavorite(summary.id, summary.mediaType)
    toast({
      title: wasFavorite ? 'Favorilerden çıkarıldı' : 'Favorilere eklendi',
      description: summary.title,
      action: wasFavorite ? { label: 'Geri al', onClick: () => useLibraryStore.getState().toggleFavorite(summary.id, summary.mediaType) } : undefined,
    })
  }

  function dismiss(summary: MediaSummary) {
    const profile = useProfileStore.getState()
    const current = profile.profile.dismissedIds ?? []
    if (current.includes(summary.id)) return
    void profile.updateProfile({ dismissedIds: [...current, summary.id] })
    toast({
      title: 'Bir daha önerilmeyecek',
      description: summary.title,
      action: {
        label: 'Geri al',
        onClick: () => {
          const ids = useProfileStore.getState().profile.dismissedIds ?? []
          void useProfileStore.getState().updateProfile({ dismissedIds: ids.filter((id) => id !== summary.id) })
        },
      },
    })
  }

  function addToWatchlist(summary: MediaSummary) {
    void useMediaCacheStore.getState().cache([summary])
    void useLibraryStore.getState().addToWatchlist(summary.id, summary.mediaType)
    toast({ title: 'İzleme listesine eklendi', description: summary.title, variant: 'success' })
  }

  function removeFromWatchlist(summary: MediaSummary) {
    const entry = useLibraryStore.getState().entries[summary.id]
    void useLibraryStore.getState().removeFromWatchlist(summary.id)
    toast({
      title: 'İzleme listesinden kaldırıldı',
      description: summary.title,
      action: {
        label: 'Geri al',
        onClick: () => useLibraryStore.getState().addToWatchlist(summary.id, summary.mediaType, entry?.watchlistPriority, entry?.watchlistNote),
      },
    })
  }

  function markWatched(summary: MediaSummary) {
    if (useProfileStore.getState().settings.confirmBeforeMarkingWatched) {
      const confirmed = window.confirm(`"${summary.title}" izlendi olarak işaretlensin mi?`)
      if (!confirmed) return
    }
    void useMediaCacheStore.getState().cache([summary])
    const before = useLibraryStore.getState()
    const prevEntry = before.entries[summary.id]
    const prevStatus = prevEntry?.status
    // markUnwatched can only restore "not in library" or "on the watchlist".
    const canUndo = !before.watchRecords.some((r) => r.mediaId === summary.id) && (prevStatus === undefined || prevStatus === 'planned')
    void useLibraryStore.getState().markWatched(summary.id, summary.mediaType, undefined, summary.runtimeMinutes)
    if (canUndo && (useProfileStore.getState().settings.askRatingAfterWatch ?? true) && !useRatingsStore.getState().ratings[summary.id]) {
      useRatePromptStore.getState().ask(summary)
    }
    // Watched titles leave Discover and recommendations right away, so a
    // mis-tap needs a one-tap way back.
    toast({
      title: 'İzlendi olarak işaretlendi',
      description: summary.title,
      variant: 'success',
      action: !canUndo
        ? undefined
        : {
            label: 'Geri al',
            onClick: async () => {
              const store = useLibraryStore.getState()
              if (useRatePromptStore.getState().pending?.id === summary.id) useRatePromptStore.getState().dismiss()
              await store.markUnwatched(summary.id)
              if (prevEntry?.status === 'planned') {
                await store.addToWatchlist(summary.id, summary.mediaType, prevEntry.watchlistPriority, prevEntry.watchlistNote)
              }
            },
          },
    })
  }

  function markUnwatched(summary: MediaSummary) {
    void useLibraryStore.getState().markUnwatched(summary.id)
    toast({ title: 'İzlenmedi olarak işaretlendi', description: summary.title })
  }

  return { toggleFavorite, addToWatchlist, removeFromWatchlist, markWatched, markUnwatched, dismiss }
}
