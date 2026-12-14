import type { MediaDetail, MediaSummary } from '@/types/media'
import type { TasteProfile } from '@/utils/tasteProfile'
import { genreName } from '@/data/genres'

export interface Match {
  /** 0-100: how likely the user is to like this title. */
  percent: number
  /** Short, plain reasons, strongest first; `tone` says which way each pulls. */
  reasons: { text: string; tone: 'up' | 'down' }[]
}

const rankDecay = (rank: number) => 1 / (1 + rank * 0.12)

function bayes(voteAverage: number | null, voteCount: number | undefined, isMovie: boolean): number {
  const r = voteAverage ?? 0
  if (voteCount === undefined) return 0.7 * r + 0.3 * 6.6
  const m = isMovie ? 250 : 120
  return (voteCount / (voteCount + m)) * r + (m / (voteCount + m)) * 6.6
}

const votes = (n: number) => (n >= 1000 ? `${Math.round(n / 1000).toLocaleString('tr-TR')} bin` : n.toLocaleString('tr-TR'))

interface Fit {
  content: number
  quality: number
  era: number
  type: number
  best?: number
  worst?: number
  taste: (g: number) => number
}

/** Everything about a title's fit that needs no network: genres, rating,
 * era and movie/show balance. */
function fitOf(item: MediaSummary, genreIds: number[], profile: TasteProfile): Fit {
  const tasteMax = Math.max(1e-6, ...[...profile.genres.values()].map(Math.abs))
  const taste = (g: number) => (profile.genres.get(g) ?? 0) / tasteMax
  const mean = genreIds.length > 0 ? genreIds.reduce((sum, g) => sum + taste(g), 0) / genreIds.length : 0
  const sorted = [...genreIds].sort((a, b) => taste(b) - taste(a))
  const best = sorted[0]
  const worst = sorted[sorted.length - 1]
  const content = genreIds.length > 0 ? 0.55 * mean + 0.45 * Math.max(mean, taste(best)) : 0
  const rating = bayes(item.voteAverage, item.voteCount, item.mediaType === 'movie')
  const quality = Math.min(1, Math.max(0, (rating - 6) / 2.4))
  const era = profile.yearMean === null || !item.year ? 0.5 : Math.exp(-((item.year - profile.yearMean) ** 2) / (2 * profile.yearSpread ** 2))
  const type = item.mediaType === 'tv' ? profile.tvShare : 1 - profile.tvShare
  return { content, quality, era, type, best, worst, taste }
}

function toPercent(collab: number, f: Fit): number {
  const raw = 0.5 + 0.3 * Math.tanh(collab / 1.5) + 0.28 * f.content + 0.16 * (f.quality - 0.5) + 0.06 * (f.era - 0.5) + 0.04 * (f.type - 0.5)
  return Math.round(Math.min(98, Math.max(20, raw * 100)))
}

/** The same "% match" from a summary alone (no recommendation links) -
 * for lists, where fetching every detail would be too much. */
export function quickMatch(item: MediaSummary, profile: TasteProfile): number | null {
  if (profile.signals.length < 4) return null
  return toPercent(0, fitOf(item, item.genreIds, profile))
}

/**
 * A Netflix-style "% match" for one title, from the same taste profile the
 * home recommendations use. Links run both ways: if TMDB says people who
 * watched this also watched a film you gave 5★, that is the strongest hint
 * there is. Null when there's too little history to say anything honest.
 */
export function matchFor(detail: MediaDetail, profile: TasteProfile): Match | null {
  if (profile.signals.length < 4) return null

  const signalById = new Map(profile.signals.map((s) => [s.summary.id, s]))
  let collab = 0
  const likedLinks: string[] = []
  const dislikedLinks: string[] = []
  const scan = (list: { id: string }[], factor: number) =>
    list.forEach((m, i) => {
      const s = signalById.get(m.id)
      if (!s || s.summary.id === detail.id) return
      const w = s.affinity * s.recency * factor * rankDecay(i)
      collab += w
      if (s.affinity > 0.5 && !likedLinks.includes(s.summary.title)) likedLinks.push(s.summary.title)
      if (s.affinity <= -0.5 && !dislikedLinks.includes(s.summary.title)) dislikedLinks.push(s.summary.title)
    })
  scan(detail.recommendations, 1)
  scan(detail.similar, 0.5)

  const ids = detail.genreIds.length > 0 ? detail.genreIds : detail.genres.map((g) => g.id)
  const fit = fitOf(detail, ids, profile)
  const { quality, era, best, worst, taste } = fit
  const percent = toPercent(collab, fit)

  const reasons: Match['reasons'] = []
  if (likedLinks.length > 0) {
    const names = likedLinks.slice(0, 2).join(' ve ')
    reasons.push({ text: `${names} izleyenler bunu da seviyor`, tone: 'up' })
  }
  if (best !== undefined && taste(best) > 0.35) reasons.push({ text: `Sevdiğin ${genreName(best).toLocaleLowerCase('tr-TR')} türünden`, tone: 'up' })
  if (quality > 0.75 && detail.voteAverage) {
    reasons.push({
      text: detail.voteCount ? `Çok beğenilmiş: ${detail.voteAverage.toFixed(1)} · ${votes(detail.voteCount)} oy` : `Çok beğenilmiş: ${detail.voteAverage.toFixed(1)}`,
      tone: 'up',
    })
  }
  if (dislikedLinks.length > 0) reasons.push({ text: `Beğenmediğin ${dislikedLinks[0]} ile bağlantılı`, tone: 'down' })
  if (worst !== undefined && taste(worst) < -0.2) reasons.push({ text: `${genreName(worst)} genelde sana göre değil`, tone: 'down' })
  if (era < 0.25 && detail.year && profile.yearMean !== null) {
    reasons.push({ text: detail.year < profile.yearMean ? 'Genelde daha yeni yapımları seviyorsun' : 'Genelde daha eski yapımları seviyorsun', tone: 'down' })
  }
  if (detail.voteCount !== undefined && detail.voteCount < 150) reasons.push({ text: 'Az oy almış, tahmin belirsiz', tone: 'down' })

  return { percent, reasons: reasons.slice(0, 4) }
}
