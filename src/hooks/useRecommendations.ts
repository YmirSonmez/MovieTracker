import { useEffect, useMemo, useState } from 'react'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useProfileStore } from '@/store/profileStore'
import { gatherCandidates, type Candidate } from '@/services/recommendations'
import { buildTasteProfile, dislikedSeeds, pickSeeds, type TasteProfile } from '@/utils/tasteProfile'
import { rankRecommendations, type Recommendation } from '@/utils/recommend'
import type { MediaSummary } from '@/types/media'

const NO_IDS: string[] = []

/** The user's taste, recomputed whenever the library changes. */
export function useTasteProfile(): TasteProfile {
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const mediaCache = useMediaCacheStore((s) => s.items)
  const dismissedIds = useProfileStore((s) => s.profile.dismissedIds ?? NO_IDS)
  const favoriteGenreIds = useProfileStore((s) => s.profile.favoriteGenreIds)

  return useMemo(() => {
    const profile = buildTasteProfile({ entries, watchRecords, episodeProgress, ratings, mediaCache, dismissedIds })
    // Genres picked by hand in Settings outrank anything inferred.
    if (favoriteGenreIds.length > 0) {
      const top = Math.max(1, ...profile.genres.values())
      favoriteGenreIds.forEach((g, i) => profile.genres.set(g, (profile.genres.get(g) ?? 0) + top * (0.8 - i * 0.1)))
    }
    return profile
  }, [entries, watchRecords, episodeProgress, ratings, mediaCache, dismissedIds, favoriteGenreIds])
}

/** The user's strongest genres, best first. */
export function topGenres(profile: TasteProfile, count = 2): number[] {
  return [...profile.genres.entries()]
    .filter(([, w]) => w > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([g]) => g)
}

/**
 * Personal recommendations: candidates linked to the user's favorites
 * (fetched once per set of seeds, from the query cache when warm), ranked
 * together with `pool` against their taste profile. Marking something
 * watched re-ranks instantly; the network is only touched when the seeds
 * themselves change.
 */
export function useRecommendations(profile: TasteProfile, pool: MediaSummary[], limit = 16, enabled = true): Recommendation[] {
  const seeds = useMemo(() => pickSeeds(profile), [profile])
  const disliked = useMemo(() => dislikedSeeds(profile), [profile])
  const seedKey = [...seeds, ...disliked].map((s) => `${s.summary.id}:${s.affinity.toFixed(1)}`).join(',')
  const [candidates, setCandidates] = useState<Candidate[]>([])

  useEffect(() => {
    let cancelled = false
    if (!enabled || (seeds.length === 0 && disliked.length === 0)) {
      setCandidates([])
      return
    }
    gatherCandidates(seeds, disliked).then((found) => {
      if (!cancelled) setCandidates(found)
    })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seedKey is the seeds' identity by value
  }, [seedKey, enabled])

  return useMemo(() => rankRecommendations({ candidates, pool, profile, limit }), [candidates, pool, profile, limit])
}
