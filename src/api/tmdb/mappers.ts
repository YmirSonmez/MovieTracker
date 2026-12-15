import { tmdbImageUrl } from './client'
import type {
  TMDBCastMember,
  TMDBCredits,
  TMDBCrewMember,
  TMDBEpisode,
  TMDBMovieDetail,
  TMDBMovieSummary,
  TMDBPersonCredit,
  TMDBPersonDetail,
  TMDBProvider,
  TMDBSeasonDetail,
  TMDBTVDetail,
  TMDBTVSummary,
  TMDBVideo,
  TMDBWatchProviders,
} from './types'
import type {
  CastMember,
  CrewMember,
  Episode,
  MediaSummary,
  MovieDetail,
  PersonCredit,
  PersonDetail,
  Season,
  TVShowDetail,
  TVStatus,
  WatchProvider,
  WatchProviders,
} from '@/types/media'

function yearFrom(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null
  const year = Number(dateStr.slice(0, 4))
  return Number.isFinite(year) ? year : null
}

export function mapMovieSummary(raw: TMDBMovieSummary): MediaSummary {
  return {
    id: `movie-${raw.id}`,
    mediaType: 'movie',
    title: raw.title,
    originalTitle: raw.original_title,
    overview: raw.overview,
    posterPath: tmdbImageUrl(raw.poster_path, 'w500'),
    backdropPath: tmdbImageUrl(raw.backdrop_path, 'w1280'),
    year: yearFrom(raw.release_date),
    voteAverage: raw.vote_average,
    voteCount: raw.vote_count,
    genreIds: raw.genre_ids ?? [],
  }
}

export function mapTVSummary(raw: TMDBTVSummary): MediaSummary {
  return {
    id: `tv-${raw.id}`,
    mediaType: 'tv',
    title: raw.name,
    originalTitle: raw.original_name,
    overview: raw.overview,
    posterPath: tmdbImageUrl(raw.poster_path, 'w500'),
    backdropPath: tmdbImageUrl(raw.backdrop_path, 'w1280'),
    year: yearFrom(raw.first_air_date),
    voteAverage: raw.vote_average,
    voteCount: raw.vote_count,
    genreIds: raw.genre_ids ?? [],
  }
}

function mapCast(credits?: TMDBCredits): CastMember[] {
  if (!credits) return []
  return credits.cast.slice(0, 20).map(
    (c: TMDBCastMember): CastMember => ({
      id: `person-${c.id}`,
      name: c.name,
      profilePath: tmdbImageUrl(c.profile_path, 'w185'),
      knownForDepartment: c.known_for_department,
      character: c.character,
      order: c.order,
    }),
  )
}

function mapCrew(credits?: TMDBCredits): CrewMember[] {
  if (!credits) return []
  return credits.crew.slice(0, 20).map(
    (c: TMDBCrewMember): CrewMember => ({
      id: `person-${c.id}`,
      name: c.name,
      profilePath: tmdbImageUrl(c.profile_path, 'w185'),
      knownForDepartment: c.known_for_department,
      job: c.job,
      department: c.department,
    }),
  )
}

function findDirector(credits?: TMDBCredits): CrewMember | null {
  const crew = mapCrew(credits)
  return crew.find((c) => c.job === 'Director') ?? null
}

export function mapMovieDetail(raw: TMDBMovieDetail): MovieDetail {
  return {
    ...mapMovieSummary(raw),
    mediaType: 'movie',
    runtime: raw.runtime,
    releaseDate: raw.release_date,
    genres: raw.genres,
    director: findDirector(raw.credits),
    cast: mapCast(raw.credits),
    crew: mapCrew(raw.credits),
    similar: (raw.similar?.results ?? []).map(mapMovieSummary),
    recommendations: (raw.recommendations?.results ?? []).map(mapMovieSummary),
    productionCountries: (raw.production_countries ?? []).map((c) => c.name),
    watchProviders: mapWatchProviders(raw['watch/providers']),
    trailerKey: pickTrailer(raw.videos?.results),
  }
}

/** A YouTube trailer, preferring Turkish, then official, then any teaser. */
export function pickTrailer(videos: TMDBVideo[] | undefined): string | undefined {
  const youtube = (videos ?? []).filter((v) => v.site === 'YouTube' && (v.type === 'Trailer' || v.type === 'Teaser'))
  const score = (v: TMDBVideo) => (v.iso_639_1 === 'tr' ? 4 : 0) + (v.type === 'Trailer' ? 2 : 0) + (v.official ? 1 : 0)
  return youtube.sort((a, b) => score(b) - score(a))[0]?.key
}

const JOB_TR: Record<string, string> = {
  Director: 'Yönetmen',
  Screenplay: 'Senarist',
  Writer: 'Yazar',
  Producer: 'Yapımcı',
  'Executive Producer': 'Yürütücü yapımcı',
  'Original Music Composer': 'Besteci',
  'Director of Photography': 'Görüntü yönetmeni',
  Creator: 'Yaratıcı',
  Novel: 'Roman',
  Editor: 'Kurgu',
}

export function mapPersonDetail(raw: TMDBPersonDetail): PersonDetail {
  const credits: PersonCredit[] = []
  const toMedia = (c: TMDBPersonCredit): MediaSummary =>
    c.media_type === 'movie'
      ? mapMovieSummary({ ...c, title: c.title ?? c.name ?? '', release_date: c.release_date ?? null })
      : mapTVSummary({ ...c, name: c.name ?? c.title ?? '', first_air_date: c.first_air_date ?? null })
  for (const c of raw.combined_credits?.cast ?? []) {
    if (c.media_type !== 'movie' && c.media_type !== 'tv') continue
    credits.push({ media: toMedia(c), role: c.character ?? '', kind: 'cast', popularity: (c.popularity ?? 0) + (c.vote_count ?? 0) / 500 })
  }
  for (const c of raw.combined_credits?.crew ?? []) {
    if (c.media_type !== 'movie' && c.media_type !== 'tv') continue
    credits.push({ media: toMedia(c), role: JOB_TR[c.job ?? ''] ?? c.job ?? '', kind: 'crew', popularity: (c.popularity ?? 0) + (c.vote_count ?? 0) / 500 })
  }
  return {
    id: `person-${raw.id}`,
    name: raw.name,
    profilePath: tmdbImageUrl(raw.profile_path, 'w342'),
    knownForDepartment: raw.known_for_department,
    biography: raw.biography,
    birthday: raw.birthday,
    deathday: raw.deathday,
    placeOfBirth: raw.place_of_birth,
    credits,
  }
}

const PROVIDER_REGION = 'TR'

export function mapProviders(list: TMDBProvider[] | undefined): WatchProvider[] {
  return [...(list ?? [])]
    .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
    .map((p) => ({ id: p.provider_id, name: p.provider_name, logoPath: tmdbImageUrl(p.logo_path, 'w92') }))
}

export function mapWatchProviders(raw: TMDBWatchProviders | undefined): WatchProviders | undefined {
  const region = raw?.results?.[PROVIDER_REGION]
  if (!region) return undefined
  const stream = mapProviders([...(region.flatrate ?? []), ...(region.free ?? []), ...(region.ads ?? [])])
  const seen = new Set<number>()
  return {
    link: region.link ?? null,
    stream: stream.filter((p) => !seen.has(p.id) && seen.add(p.id)),
    rent: mapProviders(region.rent),
    buy: mapProviders(region.buy),
  }
}

const TV_STATUS_MAP: Record<string, TVStatus> = {
  'Returning Series': 'returning',
  Ended: 'ended',
  Canceled: 'canceled',
  'In Production': 'in_production',
  Planned: 'planned',
  Pilot: 'planned',
}

export function mapEpisode(showId: string, raw: TMDBEpisode): Episode {
  return {
    id: `${showId}-s${raw.season_number}e${raw.episode_number}`,
    showId,
    seasonNumber: raw.season_number,
    episodeNumber: raw.episode_number,
    name: raw.name,
    overview: raw.overview,
    airDate: raw.air_date,
    runtime: raw.runtime,
    stillPath: tmdbImageUrl(raw.still_path, 'w300'),
    voteAverage: raw.vote_count ? raw.vote_average : undefined,
    voteCount: raw.vote_count,
  }
}

export function mapSeasonDetail(showId: string, raw: TMDBSeasonDetail): Season {
  return {
    id: `${showId}-s${raw.season_number}`,
    showId,
    seasonNumber: raw.season_number,
    name: raw.name,
    overview: raw.overview,
    posterPath: tmdbImageUrl(raw.poster_path, 'w342'),
    airDate: raw.air_date,
    episodeCount: raw.episode_count,
    episodes: raw.episodes.map((ep) => mapEpisode(showId, ep)),
  }
}

export function mapTVDetail(raw: TMDBTVDetail, seasons: Season[]): TVShowDetail {
  return {
    ...mapTVSummary(raw),
    mediaType: 'tv',
    firstAirDate: raw.first_air_date,
    lastAirDate: raw.last_air_date,
    status: TV_STATUS_MAP[raw.status] ?? 'unknown',
    network: raw.networks?.[0]?.name ?? null,
    numberOfSeasons: raw.number_of_seasons,
    numberOfEpisodes: raw.number_of_episodes,
    genres: raw.genres,
    cast: mapCast(raw.credits),
    crew: mapCrew(raw.credits),
    seasons,
    similar: (raw.similar?.results ?? []).map(mapTVSummary),
    recommendations: (raw.recommendations?.results ?? []).map(mapTVSummary),
    watchProviders: mapWatchProviders(raw['watch/providers']),
    trailerKey: pickTrailer(raw.videos?.results),
  }
}
