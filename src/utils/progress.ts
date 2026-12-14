import type { Episode, Season } from '@/types/media'
import type { EpisodeProgress } from '@/types/watch'
import { episodeProgressId } from './id'

function sortedEpisodes(seasons: Season[]): Episode[] {
  return [...seasons]
    .sort((a, b) => a.seasonNumber - b.seasonNumber)
    .flatMap((season) => [...season.episodes].sort((a, b) => a.episodeNumber - b.episodeNumber))
}

export function isEpisodeWatched(
  progress: EpisodeProgress[],
  showId: string,
  seasonNumber: number,
  episodeNumber: number,
): boolean {
  const id = episodeProgressId(showId, seasonNumber, episodeNumber)
  return progress.some((p) => p.id === id && p.watched)
}

export interface ShowCompletion {
  watchedCount: number
  totalCount: number
  percent: number
}

export function getSeasonCompletion(season: Season, progress: EpisodeProgress[]): ShowCompletion {
  const watchedIds = new Set(progress.filter((p) => p.watched).map((p) => p.id))
  const watchedCount = season.episodes.filter((e) => watchedIds.has(episodeProgressId(e.showId, e.seasonNumber, e.episodeNumber))).length
  const totalCount = season.episodes.length
  return {
    watchedCount,
    totalCount,
    percent: totalCount === 0 ? 0 : Math.round((watchedCount / totalCount) * 100),
  }
}

export function getShowCompletion(seasons: Season[], progress: EpisodeProgress[]): ShowCompletion {
  const episodes = sortedEpisodes(seasons)
  const watchedIds = new Set(progress.filter((p) => p.watched).map((p) => p.id))
  const watchedCount = episodes.filter((e) => watchedIds.has(episodeProgressId(e.showId, e.seasonNumber, e.episodeNumber))).length
  const totalCount = episodes.length
  return {
    watchedCount,
    totalCount,
    percent: totalCount === 0 ? 0 : Math.round((watchedCount / totalCount) * 100),
  }
}

/**
 * "Continue watching" target: the earliest unwatched episode in broadcast
 * order. Sequential viewing (S1E1, E2, E3 watched) resolves to S1E4 exactly
 * as expected; if the user skipped an episode, this surfaces that gap
 * instead of silently jumping past it - the user can still open any later
 * episode directly from the season view if the skip was intentional.
 */
export function getNextEpisode(seasons: Season[], progress: EpisodeProgress[]): Episode | null {
  const episodes = sortedEpisodes(seasons)
  const watchedIds = new Set(progress.filter((p) => p.watched).map((p) => p.id))
  return episodes.find((e) => !watchedIds.has(episodeProgressId(e.showId, e.seasonNumber, e.episodeNumber))) ?? null
}

export function getLastWatchedEpisode(seasons: Season[], progress: EpisodeProgress[]): Episode | null {
  const episodes = sortedEpisodes(seasons)
  const watched = progress.filter((p) => p.watched)
  if (watched.length === 0) return null
  const watchedIds = new Set(watched.map((p) => p.id))
  const reversed = [...episodes].reverse()
  return reversed.find((e) => watchedIds.has(episodeProgressId(e.showId, e.seasonNumber, e.episodeNumber))) ?? null
}

export interface FinishForecast {
  /** Aired episodes not yet watched. */
  remaining: number
  /** Days to finish at the recent pace; null without a pace to go on. */
  etaDays: number | null
}

const DAY = 86_400_000
const PACE_WINDOW_DAYS = 28

/**
 * How much of a show is left and, at the pace of the last four weeks,
 * roughly when it'll be done. Only aired episodes count - an announced
 * season doesn't make you "behind".
 */
export function finishForecast(seasons: Season[], progress: EpisodeProgress[], showId: string, now = Date.now()): FinishForecast {
  const today = new Date(now).toISOString().slice(0, 10)
  const watchedIds = new Set(progress.filter((p) => p.watched).map((p) => p.id))
  const remaining = sortedEpisodes(seasons).filter(
    (e) => e.seasonNumber > 0 && (!e.airDate || e.airDate <= today) && !watchedIds.has(episodeProgressId(e.showId, e.seasonNumber, e.episodeNumber)),
  ).length

  const recent = progress.filter((p) => p.showId === showId && p.watched && p.watchedAt && now - new Date(p.watchedAt).getTime() < PACE_WINDOW_DAYS * DAY)
  if (recent.length < 2 || remaining === 0) return { remaining, etaDays: null }
  // A show started a week ago is paced over that week, not four.
  const first = Math.min(...recent.map((p) => new Date(p.watchedAt!).getTime()))
  const span = Math.max(7, (now - first) / DAY)
  const perDay = recent.length / span
  return { remaining, etaDays: Math.max(1, Math.ceil(remaining / perDay)) }
}

/** Short ("14 bölüm · ~2 haftada biter") and full wording of a forecast. */
export function forecastLabel({ remaining, etaDays }: FinishForecast): { short: string; full: string } | null {
  if (remaining === 0) return null
  if (etaDays === null) return { short: `${remaining} bölüm kaldı`, full: `${remaining} bölüm kaldı` }
  const when =
    etaDays <= 1 ? 'bugün bitebilir' : etaDays <= 10 ? `~${etaDays} günde biter` : etaDays <= 60 ? `~${Math.round(etaDays / 7)} haftada biter` : `~${Math.round(etaDays / 30)} ayda biter`
  return { short: `${remaining} bölüm · ${when}`, full: `${remaining} bölüm kaldı; son haftalardaki temponla ${when.replace('~', 'yaklaşık ')}` }
}
