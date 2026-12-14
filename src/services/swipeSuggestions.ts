import { fetchQuery } from './queryCache'
import { queries } from './queries'
import type { MediaDetail, MediaSummary } from '@/types/media'

/** A title offered in "Hızlı Tara", with why it was picked. */
export interface Suggestion {
  summary: MediaSummary
  /** Shown on the card, e.g. "Inception izleyenler bunu da izledi". */
  reason?: string
  score: number
}

/** How strongly each kind of link says "you've probably seen this too". */
const WEIGHT = { recommendation: 3, director: 3, similar: 2, cast: 1.5, genre: 1 }

/**
 * Titles connected to one the user has seen: TMDB's recommendations and
 * similar titles, the director's other films and the lead's best-known
 * work. Falls back to popular titles of the same genre when the source has
 * no links (the offline catalog). Never throws - a failed lookup is just
 * no suggestions.
 */
export async function relatedTo(seed: MediaSummary): Promise<Suggestion[]> {
  const out: Suggestion[] = []
  const add = (items: MediaSummary[], score: number, reason: string, limit = 12) => {
    for (const summary of items.slice(0, limit)) if (summary.id !== seed.id) out.push({ summary, score, reason })
  }
  try {
    const detail: MediaDetail | null =
      seed.mediaType === 'movie' ? await fetchQuery(queries.movieDetail(seed.id)) : await fetchQuery(queries.showDetail(seed.id))
    if (!detail) return out
    add(detail.recommendations, WEIGHT.recommendation, `${seed.title} izleyenler bunu da izledi`)
    add(detail.similar, WEIGHT.similar, `${seed.title} sevenler için`)

    const people: Promise<void>[] = []
    const director = detail.mediaType === 'movie' ? detail.director : null
    if (director) {
      people.push(
        fetchQuery(queries.personDetail(director.id))
          .then((person) => {
            const films = (person?.credits ?? []).filter((c) => c.kind === 'crew' && c.role === 'Yönetmen').sort((a, b) => b.popularity - a.popularity)
            add(films.map((c) => c.media), WEIGHT.director, `${director.name} filmi`, 10)
          })
          .catch(() => {}),
      )
    }
    const lead = detail.cast[0]
    if (lead) {
      people.push(
        fetchQuery(queries.personDetail(lead.id))
          .then((person) => {
            const roles = (person?.credits ?? []).filter((c) => c.kind === 'cast').sort((a, b) => b.popularity - a.popularity)
            add(roles.map((c) => c.media), WEIGHT.cast, `${lead.name} oynuyor`, 6)
          })
          .catch(() => {}),
      )
    }
    await Promise.all(people)

    if (out.length < 4 && seed.genreIds[0]) {
      const sameGenre = await fetchQuery(queries.discover(seed.mediaType, { genreId: seed.genreIds[0], sort: 'popularity' })).catch(() => [])
      add(sameGenre, WEIGHT.genre, `${seed.title} sevenler için`, 10)
    }
  } catch {
    // No details for this title: nothing to suggest from it.
  }
  return out
}

/**
 * Merges suggestions from many seeds: a title several of them point to
 * gathers all their weight (and is very likely seen), keeping the reason
 * from its strongest single link.
 */
export function mergeSuggestions(lists: Suggestion[][]): Suggestion[] {
  const merged = new Map<string, Suggestion & { best: number }>()
  for (const list of lists) {
    for (const s of list) {
      const existing = merged.get(s.summary.id)
      if (!existing) merged.set(s.summary.id, { ...s, best: s.score })
      else {
        existing.score += s.score
        if (s.score > existing.best) {
          existing.best = s.score
          existing.reason = s.reason
        }
      }
    }
  }
  return [...merged.values()]
    .sort((a, b) => b.score - a.score || (b.summary.voteAverage ?? 0) - (a.summary.voteAverage ?? 0))
    .map(({ summary, reason, score }) => ({ summary, reason, score }))
}
