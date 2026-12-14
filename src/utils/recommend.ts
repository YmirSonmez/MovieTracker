import type { MediaSummary } from '@/types/media'
import type { Candidate } from '@/services/recommendations'
import { dailyNoise, type TasteProfile } from '@/utils/tasteProfile'
import { genreName } from '@/data/genres'

export interface Recommendation {
  summary: MediaSummary
  /** Why it's here, in a few words ("Interstellar sevenlere"); empty when
   * there's nothing specific to say. */
  reason: string
  score: number
}

interface RankOptions {
  /** Titles linked to the user's history (see services/recommendations). */
  candidates: Candidate[]
  /** Broader lists (trending, top rated, favorite genres) to fill in from. */
  pool: MediaSummary[]
  profile: TasteProfile
  limit?: number
  now?: number
}

const W = { collab: 0.42, content: 0.26, quality: 0.2, era: 0.07, type: 0.05 }

/** TMDB's average, pulled toward a neutral 6.6 until enough people have
 * voted: a 9.1 from 40 votes ranks below an 8.4 from 20,000. */
function bayesianRating(item: MediaSummary): number {
  const r = item.voteAverage ?? 0
  const C = 6.6
  if (item.voteCount === undefined) return 0.7 * r + 0.3 * C
  const m = item.mediaType === 'movie' ? 250 : 120
  return (item.voteCount / (item.voteCount + m)) * r + (m / (item.voteCount + m)) * C
}

function jaccard(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0) return 0
  const set = new Set(a)
  const inter = b.filter((x) => set.has(x)).length
  return inter / (a.length + b.length - inter)
}

/**
 * "Senin için": a hybrid ranker in the spirit of real recommenders, small
 * enough to run on the phone.
 *
 * - collaborative: how strongly TMDB's "watched X, also watched Y" graph
 *   ties a title to what the user loved (several favorites pointing at the
 *   same title add up; links from disliked titles subtract);
 * - content: overlap with the user's genre taste, with ubiquitous genres
 *   (Dram…) weighted down by IDF so they don't drown out the telling ones;
 * - quality: a vote-count-aware Bayesian rating;
 * - era and movie/show balance from what the user actually likes;
 *
 * then re-ranked for variety (MMR), so the shelf isn't five films from the
 * same seed. A little day-seeded noise keeps it fresh from day to day.
 */
export function rankRecommendations({ candidates, pool, profile, limit = 16, now = Date.now() }: RankOptions): Recommendation[] {
  const currentYear = new Date(now).getFullYear()
  const items = new Map<string, Candidate>()
  for (const c of candidates) items.set(c.summary.id, { summary: c.summary, links: [...(items.get(c.summary.id)?.links ?? []), ...c.links] })
  for (const summary of pool) if (!items.has(summary.id)) items.set(summary.id, { summary, links: [] })

  const eligible = [...items.values()].filter(({ summary }) => {
    if (profile.knownIds.has(summary.id)) return false
    if (!summary.posterPath) return false
    // Unreleased or unrated: nothing to go on yet.
    if (!summary.year || summary.year > currentYear || !summary.voteAverage) return false
    return true
  })
  if (eligible.length === 0) return []

  const df = new Map<number, number>()
  for (const { summary } of eligible) for (const g of summary.genreIds) df.set(g, (df.get(g) ?? 0) + 1)
  const idf = (g: number) => Math.log(1 + eligible.length / (1 + (df.get(g) ?? 0)))
  const tasteMax = Math.max(1e-6, ...[...profile.genres.values()].map(Math.abs))
  const taste = (g: number) => (profile.genres.get(g) ?? 0) / tasteMax

  const maxCollab = Math.max(1e-6, ...eligible.map((c) => c.links.reduce((sum, l) => sum + l.weight, 0)))

  const scored = eligible.map(({ summary, links }) => {
    const collab = links.reduce((sum, l) => sum + l.weight, 0) / maxCollab
    let idfSum = 0
    let contentSum = 0
    let bestGenre: number | null = null
    for (const g of summary.genreIds) {
      const w = idf(g)
      idfSum += w
      contentSum += taste(g) * w
      if (taste(g) > 0 && (bestGenre === null || taste(g) * w > taste(bestGenre) * idf(bestGenre))) bestGenre = g
    }
    // The weighted mean alone punishes a film for also being an adventure;
    // blend in its single best-matching genre.
    const mean = idfSum > 0 ? contentSum / idfSum : 0
    const best = bestGenre === null ? mean : Math.max(mean, taste(bestGenre))
    const content = 0.55 * mean + 0.45 * best
    const bayes = bayesianRating(summary)
    const quality = Math.min(1, Math.max(0, (bayes - 6) / 2.4))
    const era = profile.yearMean === null ? 0.5 : Math.exp(-((summary.year! - profile.yearMean) ** 2) / (2 * profile.yearSpread ** 2))
    const type = summary.mediaType === 'tv' ? profile.tvShare : 1 - profile.tvShare

    let score = W.collab * Math.max(-1, Math.min(1, collab)) + W.content * content + W.quality * quality + W.era * era + W.type * type
    if (bayes < 6.2) score -= 0.15
    // Too few votes to trust either way.
    if (summary.voteCount !== undefined && summary.voteCount < 150) score -= 0.12
    score += (dailyNoise(summary.id, now) - 0.5) * 0.04

    const positive = links.filter((l) => l.weight > 0).sort((a, b) => b.weight - a.weight)
    const top = positive[0]
    const sources = new Set(positive.map((l) => l.source))
    let reason: string
    if (top && sources.size >= 3) reason = `${top.source} ve ${sources.size - 1} favorinle bağlantılı`
    else if (top?.kind === 'director') reason = `${top.source} filmi`
    else if (top?.kind === 'recommendation') reason = `${top.source} sevenlere`
    else if (top) reason = `${top.source} tadında`
    else if (bestGenre !== null && content > 0.3) reason = `Sevdiğin ${genreName(bestGenre).toLocaleLowerCase('tr-TR')} türünden`
    else if (quality > 0.75) reason = summary.year! < currentYear - 15 ? 'Zamansız bir klasik' : 'Çok beğenilen'
    else reason = ''

    return { summary, reason, score, topSource: top?.source ?? null }
  })

  // Maximal marginal relevance: each next pick trades a little score for
  // being different from what's already on the shelf.
  const remaining = scored.sort((a, b) => b.score - a.score).slice(0, limit * 5)
  const picked: typeof remaining = []
  while (picked.length < limit && remaining.length > 0) {
    let bestIndex = 0
    let bestValue = -Infinity
    remaining.forEach((r, i) => {
      let maxSim = 0
      for (const p of picked) {
        const sim = jaccard(r.summary.genreIds, p.summary.genreIds) * 0.6 + (r.topSource && r.topSource === p.topSource ? 0.4 : 0)
        if (sim > maxSim) maxSim = sim
      }
      const value = r.score - 0.18 * maxSim
      if (value > bestValue) {
        bestValue = value
        bestIndex = i
      }
    })
    picked.push(remaining.splice(bestIndex, 1)[0])
  }
  return picked.map(({ summary, reason, score }) => ({ summary, reason, score }))
}

export function findSimilarByGenre(target: MediaSummary, pool: MediaSummary[], limit = 10): MediaSummary[] {
  const targetGenres = new Set(target.genreIds)
  return pool
    .filter((item) => item.id !== target.id)
    .map((item) => ({ item, overlap: item.genreIds.filter((g) => targetGenres.has(g)).length }))
    .filter((s) => s.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, limit)
    .map((s) => s.item)
}
