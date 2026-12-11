import { matchesSearch } from '@/utils/text'
import { MOVIES } from './movies'
import { SHOWS } from './shows'
import { toSummary } from './builders'
import type { DiscoverParams, MediaSummary, MovieDetail, TVShowDetail } from '@/types/media'

export { MOVIES, SHOWS }

export const ALL_DETAILS: Array<MovieDetail | TVShowDetail> = [...MOVIES, ...SHOWS]

const detailById = new Map(ALL_DETAILS.map((d) => [d.id, d]))
const summaryById = new Map(ALL_DETAILS.map((d) => [d.id, toSummary(d)]))

export function getMovieDetail(mediaId: string): MovieDetail | null {
  const detail = detailById.get(mediaId)
  return detail && detail.mediaType === 'movie' ? detail : null
}

export function getTVDetail(mediaId: string): TVShowDetail | null {
  const detail = detailById.get(mediaId)
  return detail && detail.mediaType === 'tv' ? detail : null
}

export function getSummary(mediaId: string): MediaSummary | undefined {
  return summaryById.get(mediaId)
}

export function getAllSummaries(): MediaSummary[] {
  return [...summaryById.values()]
}

function sortByRatingDesc(items: MediaSummary[]): MediaSummary[] {
  return [...items].sort((a, b) => (b.voteAverage ?? 0) - (a.voteAverage ?? 0))
}

function sortByYearDesc(items: MediaSummary[]): MediaSummary[] {
  return [...items].sort((a, b) => (b.year ?? 0) - (a.year ?? 0))
}

const movieSummaries = MOVIES.map(toSummary)
const showSummaries = SHOWS.map(toSummary)

export const demoCatalog = {
  movies: {
    popular: () => movieSummaries,
    topRated: () => sortByRatingDesc(movieSummaries),
    trending: () => sortByRatingDesc(movieSummaries).slice(0, 10),
    upcoming: () => sortByYearDesc(movieSummaries).slice(0, 6),
    nowPlaying: () => sortByYearDesc(movieSummaries).slice(0, 8),
  },
  tv: {
    popular: () => showSummaries,
    topRated: () => sortByRatingDesc(showSummaries),
    trending: () => sortByRatingDesc(showSummaries).slice(0, 6),
    onTheAir: () => showSummaries.filter((s) => SHOWS.find((sh) => sh.id === s.id)?.status === 'returning'),
  },
}

/** The demo-mode equivalent of a TMDB /discover call - filters/sorts over
 * the full demo pool for that media type instead of TMDB's real catalog,
 * since there's no live API to query without a key. */
export function discoverDemoCatalog(items: MediaSummary[], params: DiscoverParams): MediaSummary[] {
  let result = items
  if (params.genreId !== undefined) result = result.filter((i) => i.genreIds.includes(params.genreId!))
  if (params.year !== undefined) result = result.filter((i) => i.year === params.year)
  if (params.minRating !== undefined) result = result.filter((i) => (i.voteAverage ?? 0) >= params.minRating!)
  if (params.sort === 'rating') result = sortByRatingDesc(result)
  if (params.sort === 'year') result = sortByYearDesc(result)
  return result
}

export function searchDemoCatalog(query: string): { movies: MediaSummary[]; shows: MediaSummary[] } {
  const q = query.trim()
  if (!q) return { movies: [], shows: [] }
  const matches = (s: MediaSummary) => matchesSearch(s.title, q) || matchesSearch(s.originalTitle, q)
  return {
    movies: movieSummaries.filter(matches),
    shows: showSummaries.filter(matches),
  }
}
