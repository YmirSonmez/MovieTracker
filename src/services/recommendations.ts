import { fetchQuery } from './queryCache'
import { queries } from './queries'
import type { MediaDetail, MediaSummary } from '@/types/media'
import type { TitleSignal } from '@/utils/tasteProfile'

/** One way a candidate is linked to the user's history. */
export interface Link {
  /** The seen title it came from (or a director's name). */
  source: string
  kind: 'recommendation' | 'similar' | 'director'
  /** Signed strength: the seed's affinity × how high it ranked there. */
  weight: number
}

export interface Candidate {
  summary: MediaSummary
  links: Link[]
}

/** TMDB lists its best matches first; the 20th "similar" title says much less. */
const rankDecay = (rank: number) => 1 / (1 + rank * 0.12)
const KIND_WEIGHT = { recommendation: 1, similar: 0.5, director: 0.8 } as const

async function detailOf(seed: MediaSummary): Promise<MediaDetail | null> {
  try {
    return seed.mediaType === 'movie' ? await fetchQuery(queries.movieDetail(seed.id)) : await fetchQuery(queries.showDetail(seed.id))
  } catch {
    return null
  }
}

/**
 * Item-to-item candidates: everything TMDB links to the titles the user
 * loved (its "people who watched X also watched" recommendations and
 * similar titles, and a beloved director's other films) - plus, from the
 * titles they disliked, links that count against. All reads go through the
 * query cache, so a warm home page costs no requests.
 */
export async function gatherCandidates(liked: TitleSignal[], disliked: TitleSignal[]): Promise<Candidate[]> {
  const byId = new Map<string, Candidate>()
  const add = (summary: MediaSummary, link: Link) => {
    const c = byId.get(summary.id)
    if (c) c.links.push(link)
    else byId.set(summary.id, { summary, links: [link] })
  }

  const directorSeeds = new Map<string, { name: string; weight: number; seen: string }>()

  await Promise.all(
    [...liked.map((s) => ({ s, sign: 1 })), ...disliked.map((s) => ({ s, sign: -0.6 }))].map(async ({ s, sign }) => {
      const detail = await detailOf(s.summary)
      if (!detail) return
      const strength = Math.abs(s.affinity) * s.recency * sign
      detail.recommendations.forEach((m, i) =>
        add(m, { source: s.summary.title, kind: 'recommendation', weight: strength * KIND_WEIGHT.recommendation * rankDecay(i) }),
      )
      detail.similar.slice(0, 12).forEach((m, i) => add(m, { source: s.summary.title, kind: 'similar', weight: strength * KIND_WEIGHT.similar * rankDecay(i) }))
      // A director you rated highly is one of the most reliable signals there is.
      if (sign > 0 && detail.mediaType === 'movie' && detail.director && (s.rating ?? 0) >= 4) {
        const prev = directorSeeds.get(detail.director.id)
        directorSeeds.set(detail.director.id, {
          name: detail.director.name,
          weight: (prev?.weight ?? 0) + strength,
          seen: s.summary.id,
        })
      }
    }),
  )

  const directors = [...directorSeeds.entries()].sort((a, b) => b[1].weight - a[1].weight).slice(0, 3)
  await Promise.all(
    directors.map(async ([id, d]) => {
      const person = await fetchQuery(queries.personDetail(id)).catch(() => null)
      const films = (person?.credits ?? []).filter((c) => c.kind === 'crew' && c.role === 'Yönetmen').sort((a, b) => b.popularity - a.popularity)
      films.slice(0, 12).forEach((c, i) => add(c.media, { source: d.name, kind: 'director', weight: d.weight * KIND_WEIGHT.director * rankDecay(i) }))
    }),
  )

  return [...byId.values()]
}
