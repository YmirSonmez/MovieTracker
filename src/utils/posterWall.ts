import type { MediaSummary } from '@/types/media'
import type { EpisodeProgress, LibraryEntry, Rating, WatchRecord } from '@/types/watch'

export interface WallTile {
  summary: MediaSummary
  /** When it joined the wall: first watch (in the chosen year, if any). */
  at: string
  rating?: number
  favorite: boolean
}

export interface WallMonth {
  /** "2026-12" */
  key: string
  year: number
  month: number
  tiles: WallTile[]
}

export interface WallInput {
  entries: Record<string, LibraryEntry>
  watchRecords: WatchRecord[]
  episodeProgress: EpisodeProgress[]
  ratings: Record<string, Rating>
  cache: Record<string, MediaSummary>
}

/** Every title the user has watched, once, dated by its first watch -
 * movies from watch records, shows from their first watched episode (or
 * the entry itself for a show marked completed without episodes). */
export function wallTiles({ entries, watchRecords, episodeProgress, ratings, cache }: WallInput, year: number | null): WallTile[] {
  const first = new Map<string, string>()
  const note = (id: string, at: string | null | undefined) => {
    if (!at) return
    if (year !== null && new Date(at).getFullYear() !== year) return
    const prev = first.get(id)
    if (!prev || at < prev) first.set(id, at)
  }
  for (const r of watchRecords) note(r.mediaId, r.watchedAt)
  for (const p of episodeProgress) if (p.watched) note(p.showId, p.watchedAt)
  for (const e of Object.values(entries)) if (e.status === 'completed' && !first.has(e.mediaId)) note(e.mediaId, e.updatedAt)

  const tiles: WallTile[] = []
  for (const [id, at] of first) {
    const summary = cache[id]
    if (!summary?.posterPath) continue
    tiles.push({ summary, at, rating: ratings[id]?.value, favorite: Boolean(entries[id]?.isFavorite) })
  }
  return tiles.sort((a, b) => b.at.localeCompare(a.at))
}

export function wallYears(input: WallInput): number[] {
  const years = new Set<number>()
  for (const t of wallTiles(input, null)) years.add(new Date(t.at).getFullYear())
  return [...years].sort((a, b) => b - a)
}

export function groupByMonth(tiles: WallTile[]): WallMonth[] {
  const months = new Map<string, WallMonth>()
  for (const t of tiles) {
    const d = new Date(t.at)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    let m = months.get(key)
    if (!m) {
      m = { key, year: d.getFullYear(), month: d.getMonth(), tiles: [] }
      months.set(key, m)
    }
    m.tiles.push(t)
  }
  return [...months.values()].sort((a, b) => b.key.localeCompare(a.key))
}
