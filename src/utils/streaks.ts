import type { EpisodeProgress, WatchRecord } from '@/types/watch'

export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Consecutive active days ending today (or yesterday - today isn't over),
 * and the longest such run ever. */
export function computeStreaks(activeDays: Set<string>): { current: number; longest: number } {
  const sorted = [...activeDays].sort()
  let longest = 0
  let run = 0
  let prev: Date | null = null
  for (const key of sorted) {
    const [y, m, d] = key.split('-').map(Number)
    const date = new Date(y, m - 1, d)
    run = prev && Math.round((date.getTime() - prev.getTime()) / 86_400_000) === 1 ? run + 1 : 1
    longest = Math.max(longest, run)
    prev = date
  }
  let current = 0
  const cursor = new Date()
  if (!activeDays.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1)
  while (activeDays.has(dayKey(cursor))) {
    current += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return { current, longest }
}


/** Local-day keys on which anything was watched (movies or episodes). */
export function activeDays(watchRecords: WatchRecord[], episodeProgress: EpisodeProgress[]): Set<string> {
  const days = new Set<string>()
  for (const r of watchRecords) days.add(dayKey(new Date(r.watchedAt)))
  for (const p of episodeProgress) if (p.watched && p.watchedAt) days.add(dayKey(new Date(p.watchedAt)))
  return days
}
