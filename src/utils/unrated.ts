import type { MediaSummary } from '@/types/media'
import type { EpisodeProgress, LibraryEntry, Rating, WatchRecord } from '@/types/watch'

export const RATE_SKIP_KEY = 'mt-rate-skipped'

export function readRateSkipped(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(RATE_SKIP_KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

export interface Pending {
  summary: MediaSummary
  watchedAt: string
}

/** Watched but never rated: movies you've seen, shows you've finished or
 * given a real try (3+ episodes). Most recent first - fresher memories. */
export function unratedTitles(
  entries: Record<string, LibraryEntry>,
  watchRecords: WatchRecord[],
  episodeProgress: EpisodeProgress[],
  ratings: Record<string, Rating>,
  cache: Record<string, MediaSummary>,
  skipped: Set<string>,
): Pending[] {
  const last = new Map<string, string>()
  const bump = (id: string, at: string | null | undefined) => {
    if (at && (!last.has(id) || at > last.get(id)!)) last.set(id, at)
  }
  for (const r of watchRecords) bump(r.mediaId, r.watchedAt)
  const episodes = new Map<string, number>()
  for (const p of episodeProgress) {
    if (!p.watched) continue
    episodes.set(p.showId, (episodes.get(p.showId) ?? 0) + 1)
    bump(p.showId, p.watchedAt)
  }
  for (const e of Object.values(entries)) if (e.status === 'completed') bump(e.mediaId, e.updatedAt)

  const out: Pending[] = []
  for (const [id, at] of last) {
    if (ratings[id] || skipped.has(id)) continue
    const summary = cache[id]
    if (!summary) continue
    if (summary.mediaType === 'tv' && entries[id]?.status !== 'completed' && (episodes.get(id) ?? 0) < 3) continue
    out.push({ summary, watchedAt: at })
  }
  return out.sort((a, b) => b.watchedAt.localeCompare(a.watchedAt))
}
