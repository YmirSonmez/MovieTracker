import type { MediaSummary, MediaType } from '@/types/media'
import type { EpisodeProgress, LibraryEntry, Rating, WatchRecord } from '@/types/watch'

/** How much one title the user has met says about their taste: positive
 * for loved, negative for disliked or abandoned. */
export interface TitleSignal {
  summary: MediaSummary
  /** Roughly -2 (hated) … +3.5 (a favorite rated 5★, rewatched). */
  affinity: number
  /** 1 for something from this week, fading toward ~0.55 for old history. */
  recency: number
  rating?: number
}

export interface TasteProfile {
  /** Every title already seen, rated, dropped or on a list - never recommend these. */
  knownIds: Set<string>
  signals: TitleSignal[]
  /** Genre → weight; negative for genres that keep disappointing. */
  genres: Map<number, number>
  /** Weighted release year of what the user likes, and how spread out it is. */
  yearMean: number | null
  yearSpread: number
  /** Share of liked titles that are shows (0…1). */
  tvShare: number
}

export interface TasteInput {
  entries: Record<string, LibraryEntry>
  watchRecords: WatchRecord[]
  episodeProgress: EpisodeProgress[]
  ratings: Record<string, Rating>
  mediaCache: Record<string, MediaSummary>
  dismissedIds: Iterable<string>
  now?: number
}

const DAY = 86_400_000

/** Reads the whole library into one picture of what the user likes. Pure
 * and cheap - safe to recompute on every library change. */
export function buildTasteProfile({ entries, watchRecords, episodeProgress, ratings, mediaCache, dismissedIds, now = Date.now() }: TasteInput): TasteProfile {
  const lastSeen = new Map<string, string>()
  const watchCount = new Map<string, number>()
  const bump = (id: string, at: string | null | undefined) => {
    if (!at) return
    const prev = lastSeen.get(id)
    if (!prev || at > prev) lastSeen.set(id, at)
  }
  for (const r of watchRecords) {
    bump(r.mediaId, r.watchedAt)
    watchCount.set(r.mediaId, (watchCount.get(r.mediaId) ?? 0) + 1)
  }
  const episodesByShow = new Map<string, number>()
  for (const p of episodeProgress) {
    if (!p.watched) continue
    episodesByShow.set(p.showId, (episodesByShow.get(p.showId) ?? 0) + 1)
    bump(p.showId, p.watchedAt)
  }

  const knownIds = new Set<string>([...Object.keys(entries), ...watchRecords.map((r) => r.mediaId), ...episodesByShow.keys(), ...Object.keys(ratings)])
  const signals: TitleSignal[] = []

  for (const id of knownIds) {
    const summary = mediaCache[id]
    if (!summary) continue
    const entry = entries[id]
    const rating = ratings[id]?.value
    const episodes = episodesByShow.get(id) ?? 0
    const watched = watchCount.get(id) ?? 0
    const status = entry?.status
    if (status === 'planned' && rating === undefined && !entry?.isFavorite) continue

    let affinity: number
    if (rating !== undefined) {
      // 5★ → +2, 4★ → +1, 3★ → 0, 2★ → -1 …
      affinity = rating - 3
    } else if (status === 'dropped') {
      affinity = -1
    } else if (summary.mediaType === 'tv') {
      // Sticking with a show is a vote for it: the more episodes, the louder.
      affinity = status === 'completed' ? 1.1 : 0.35 + Math.min(episodes / 25, 1) * 0.75
    } else {
      affinity = watched > 0 || status === 'completed' ? 0.7 : 0.3
    }
    if (entry?.isFavorite) affinity += 1.5
    if (watched > 1) affinity += Math.min(watched - 1, 2) * 0.5
    if (status === 'dropped' && rating === undefined) affinity = Math.min(affinity, -0.5)

    const at = lastSeen.get(id) ?? entry?.updatedAt
    const ageDays = at ? Math.max(0, (now - new Date(at).getTime()) / DAY) : 365
    const recency = 0.55 + 0.45 * Math.exp(-ageDays / 240)
    signals.push({ summary, affinity, recency, rating })
  }

  const genres = new Map<number, number>()
  let yearSum = 0
  let yearWeight = 0
  let tvWeight = 0
  let likeWeight = 0
  for (const s of signals) {
    const w = s.affinity * s.recency
    // Dislikes count, but less than likes: one bad horror film shouldn't
    // erase a genre.
    const gw = w >= 0 ? w : w * 0.6
    for (const g of s.summary.genreIds) genres.set(g, (genres.get(g) ?? 0) + gw / Math.sqrt(s.summary.genreIds.length))
    if (w > 0) {
      likeWeight += w
      if (s.summary.mediaType === 'tv') tvWeight += w
      if (s.summary.year) {
        yearSum += s.summary.year * w
        yearWeight += w
      }
    }
  }
  for (const id of dismissedIds) {
    const summary = mediaCache[id]
    if (!summary) continue
    knownIds.add(id)
    for (const g of summary.genreIds) genres.set(g, (genres.get(g) ?? 0) - 0.25)
  }

  const yearMean = yearWeight > 0 ? yearSum / yearWeight : null
  let spread = 0
  if (yearMean !== null) {
    let acc = 0
    for (const s of signals) {
      const w = s.affinity * s.recency
      if (w > 0 && s.summary.year) acc += w * (s.summary.year - yearMean) ** 2
    }
    spread = Math.sqrt(acc / yearWeight)
  }

  return {
    knownIds,
    signals,
    genres,
    yearMean,
    yearSpread: Math.max(12, spread),
    tvShare: likeWeight > 0 ? tvWeight / likeWeight : 0.4,
  }
}

/** A small, stable-per-day pseudo-random number in [0, 1) for a string - so
 * picks rotate from day to day but don't reshuffle on every render. */
export function dailyNoise(key: string, now = Date.now()): number {
  const day = Math.floor(now / DAY)
  let h = 2166136261 ^ day
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return ((h >>> 0) % 10_000) / 10_000
}

/** The titles to branch out from: the strongest positive signals, with a
 * daily rotation among the runners-up so the shelf doesn't freeze. */
export function pickSeeds(profile: TasteProfile, count = 8, now = Date.now()): TitleSignal[] {
  const ranked = profile.signals
    .filter((s) => s.affinity > 0.3)
    .sort((a, b) => b.affinity * b.recency - a.affinity * a.recency)
  const head = ranked.slice(0, 3)
  const rest = ranked
    .slice(3, 24)
    .map((s) => ({ s, key: s.affinity * s.recency * (0.6 + 0.8 * dailyNoise(s.summary.id, now)) }))
    .sort((a, b) => b.key - a.key)
    .map((x) => x.s)
  return [...head, ...rest].slice(0, count)
}

export function dislikedSeeds(profile: TasteProfile, count = 3): TitleSignal[] {
  return profile.signals
    .filter((s) => s.affinity <= -1)
    .sort((a, b) => a.affinity - b.affinity)
    .slice(0, count)
}

export type { MediaType }
