import { genreName } from '@/data/genres'
import { computeStreaks, dayKey } from '@/utils/streaks'
import type { MediaSummary } from '@/types/media'
import type { EpisodeProgress, Rating, WatchRecord } from '@/types/watch'

export const MONTH_NAMES = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık']
export const WEEKDAY_NAMES = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi']

export interface Persona {
  emoji: string
  title: string
  description: string
}

export interface WrappedData {
  year: number
  movies: number
  episodes: number
  shows: number
  rewatches: number
  minutes: number
  activeDays: number
  longestStreak: number
  /** Per-month view counts, January first. */
  months: number[]
  busiestMonth: number | null
  busiestWeekday: number | null
  busiestDay: { date: Date; count: number } | null
  topGenres: { id: number; name: string; percent: number }[]
  binged: { summary: MediaSummary; count: number } | null
  topRated: { summary: MediaSummary; rating: number }[]
  first: MediaSummary | null
  latest: MediaSummary | null
  /** Distinct titles of the year with art, most watched first - for collages. */
  posters: MediaSummary[]
  persona: Persona
}

interface Input {
  year: number
  watchRecords: WatchRecord[]
  episodeProgress: EpisodeProgress[]
  ratings: Record<string, Rating>
  mediaCache: Record<string, MediaSummary>
}

interface View {
  mediaId: string
  at: Date
  minutes: number
}

function topKey<K>(map: Map<K, number>): K | null {
  let best: [K, number] | null = null
  for (const entry of map) if (!best || entry[1] > best[1]) best = entry
  return best ? best[0] : null
}

function bump<K>(map: Map<K, number>, key: K, by = 1) {
  map.set(key, (map.get(key) ?? 0) + by)
}

/** The years that have anything to tell, newest first. */
export function wrappedYears(watchRecords: WatchRecord[], episodeProgress: EpisodeProgress[]): number[] {
  const years = new Set<number>()
  for (const r of watchRecords) years.add(new Date(r.watchedAt).getFullYear())
  for (const p of episodeProgress) if (p.watched && p.watchedAt) years.add(new Date(p.watchedAt).getFullYear())
  return [...years].sort((a, b) => b - a)
}

/** Which year the "your year" story is about right now: the current one
 * from December on, last year's until mid-January, otherwise none. */
export function wrappedSeasonYear(now = new Date()): number | null {
  if (now.getMonth() === 11) return now.getFullYear()
  if (now.getMonth() === 0 && now.getDate() <= 15) return now.getFullYear() - 1
  return null
}

/** Everything the year-end story shows, computed once from local data. */
export function computeWrapped({ year, watchRecords, episodeProgress, ratings, mediaCache }: Input): WrappedData | null {
  const views: View[] = []
  let movies = 0
  let rewatches = 0
  const perShow = new Map<string, number>()
  for (const r of watchRecords) {
    const at = new Date(r.watchedAt)
    if (at.getFullYear() !== year || r.mediaType !== 'movie') continue
    movies += 1
    if (r.isRewatch) rewatches += 1
    views.push({ mediaId: r.mediaId, at, minutes: r.runtimeMinutes ?? mediaCache[r.mediaId]?.runtimeMinutes ?? 0 })
  }
  for (const p of episodeProgress) {
    if (!p.watched || !p.watchedAt) continue
    const at = new Date(p.watchedAt)
    if (at.getFullYear() !== year) continue
    bump(perShow, p.showId)
    views.push({ mediaId: p.showId, at, minutes: p.runtimeMinutes ?? mediaCache[p.showId]?.runtimeMinutes ?? 0 })
  }
  if (views.length === 0) return null
  views.sort((a, b) => a.at.getTime() - b.at.getTime())

  const minutes = views.reduce((n, v) => n + v.minutes, 0)
  const months = Array.from({ length: 12 }, () => 0)
  const weekdays = new Map<number, number>()
  const days = new Map<string, number>()
  const perTitle = new Map<string, number>()
  let night = 0
  for (const v of views) {
    months[v.at.getMonth()] += 1
    bump(weekdays, v.at.getDay())
    bump(days, dayKey(v.at))
    bump(perTitle, v.mediaId)
    const hour = v.at.getHours()
    if (hour >= 22 || hour < 5) night += 1
  }

  const busiestDayKey = topKey(days)
  const busiestDay = busiestDayKey
    ? (() => {
        const [y, m, d] = busiestDayKey.split('-').map(Number)
        return { date: new Date(y, m - 1, d), count: days.get(busiestDayKey)! }
      })()
    : null

  // Genres weighted by title, not by episode count, so one long show
  // doesn't drown out everything else.
  const genres = new Map<number, number>()
  for (const id of perTitle.keys()) for (const g of mediaCache[id]?.genreIds ?? []) bump(genres, g)
  const genreTotal = [...genres.values()].reduce((a, b) => a + b, 0)
  const topGenres = [...genres.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([id, count]) => ({ id, name: genreName(id), percent: Math.round((count / genreTotal) * 100) }))

  const bingedId = topKey(perShow)
  const binged = bingedId && mediaCache[bingedId] ? { summary: mediaCache[bingedId], count: perShow.get(bingedId)! } : null

  const topRated = [...perTitle.keys()]
    .map((id) => ({ summary: mediaCache[id], rating: ratings[id]?.value ?? 0 }))
    .filter((r): r is { summary: MediaSummary; rating: number } => Boolean(r.summary) && r.rating > 0)
    .sort((a, b) => b.rating - a.rating || (perTitle.get(b.summary.id) ?? 0) - (perTitle.get(a.summary.id) ?? 0))
    .slice(0, 5)

  const posters = [...perTitle.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => mediaCache[id])
    .filter((s): s is MediaSummary => Boolean(s?.posterPath))

  const streak = computeStreaks(new Set(days.keys())).longest

  return {
    year,
    movies,
    episodes: views.length - movies,
    shows: perShow.size,
    rewatches,
    minutes,
    activeDays: days.size,
    longestStreak: streak,
    months,
    busiestMonth: months.some((n) => n > 0) ? months.indexOf(Math.max(...months)) : null,
    busiestWeekday: topKey(weekdays),
    busiestDay,
    topGenres,
    binged,
    topRated,
    first: mediaCache[views[0].mediaId] ?? null,
    latest: mediaCache[views[views.length - 1].mediaId] ?? null,
    posters,
    persona: pickPersona({ views: views.length, movies, night, topGenreId: topGenres[0]?.id, streak, rewatches }),
  }
}

const GENRE_PERSONAS: Record<number, Persona> = {
  27: { emoji: '🕯️', title: 'Karanlık Sever', description: 'Işıkları kapatıp kalbinin hızlanmasını bekleyenlerdensin. Korku senin konfor alanın.' },
  53: { emoji: '🫀', title: 'Nefes Kesen', description: 'Koltuğun ucunda oturmayı seviyorsun. Gerilim yoksa senin için hikâye de yok.' },
  35: { emoji: '😂', title: 'Kahkaha Koleksiyoncusu', description: 'İyi bir espri kötü bir günü kurtarır, biliyorsun. Bu yıl bolca güldün.' },
  18: { emoji: '🎭', title: 'Duygu Kâşifi', description: 'Karakterlerin iç dünyası seni olay örgüsünden daha çok ilgilendiriyor. Gözlerin birkaç kez dolmuştur.' },
  878: { emoji: '🚀', title: 'Gelecek Yolcusu', description: 'Başka gezegenler, başka zamanlar, başka ihtimaller… Aklın hep bir adım ileride.' },
  10765: { emoji: '🚀', title: 'Gelecek Yolcusu', description: 'Başka dünyalar, başka zamanlar, başka ihtimaller… Aklın hep bir adım ileride.' },
  14: { emoji: '🐉', title: 'Masal Avcısı', description: 'Ejderhalar, büyüler, haritası olmayan diyarlar. Gerçek dünya sana biraz dar geliyor.' },
  80: { emoji: '🕵️', title: 'Sessiz Dedektif', description: 'Katili ilk yarım saatte tahmin edenlerdensin. Ya da en azından öyle iddia ediyorsun.' },
  9648: { emoji: '🧩', title: 'Bulmaca Çözücü', description: 'Cevabı olmayan sorular seni uyutmuyor. Her ipucunu not ediyorsun.' },
  28: { emoji: '💥', title: 'Adrenalin Bağımlısı', description: 'Patlamalar, kovalamacalar, son saniye kurtuluşları. Sakin bir sahne sana fazla uzun geliyor.' },
  10759: { emoji: '💥', title: 'Adrenalin Bağımlısı', description: 'Patlamalar, kovalamacalar, son saniye kurtuluşları. Sakin bir sahne sana fazla uzun geliyor.' },
  12: { emoji: '🧭', title: 'Maceraperest', description: 'Haritanın kenarındaki boşluk seni çağırıyor. Yolculuk varış noktasından önemli.' },
  16: { emoji: '🎨', title: 'Çizgi Ruhu', description: 'Animasyonun yalnızca çocuklar için olmadığını herkesten iyi biliyorsun.' },
  10749: { emoji: '💌', title: 'Romantik Kalp', description: 'İki kişinin birbirini bulduğu o an… Her seferinde yine inanıyorsun.' },
  10752: { emoji: '🎖️', title: 'Tarih Tanığı', description: 'Büyük hikâyelerin bedelini merak ediyorsun. Ağır ama unutulmaz filmlerin izleyicisisin.' },
  99: { emoji: '🔎', title: 'Meraklı Zihin', description: 'Gerçek hikâyeler kurgudan daha tuhaf, biliyorsun. Her belgeselden bir şey öğreniyorsun.' },
}

function pickPersona(p: { views: number; movies: number; night: number; topGenreId?: number; streak: number; rewatches: number }): Persona {
  if (p.views >= 10 && p.night / p.views >= 0.4) {
    return { emoji: '🦉', title: 'Gece Kuşu', description: 'İzlemelerinin neredeyse yarısı gece 10’dan sonra. Şehir uyurken jenerik akıyor.' }
  }
  if (p.views - p.movies >= 30 && p.views - p.movies >= p.movies * 6) {
    return { emoji: '📺', title: 'Maraton Ustası', description: '“Bir bölüm daha” senin için bir cümle değil, bir yaşam biçimi.' }
  }
  if (p.streak >= 7) {
    return { emoji: '🔥', title: 'Durdurulamaz', description: `Bir ara tam ${p.streak} gün hiç ara vermedin. Bu bir hobi değil, disiplin.` }
  }
  if (p.rewatches >= 3 && p.rewatches >= p.movies / 3) {
    return { emoji: '🔁', title: 'Sadık Seyirci', description: 'Sevdiğin filmlere dönmekten hiç sıkılmıyorsun. Her izleyişte yeni bir şey buluyorsun.' }
  }
  if (p.topGenreId && GENRE_PERSONAS[p.topGenreId]) return GENRE_PERSONAS[p.topGenreId]
  return { emoji: '🎬', title: 'Seçici Sinefil', description: 'Ne izlediğini bilerek seçiyorsun. Az ama öz.' }
}

/** "2 gün 14 saat" style: how long that really is, in human terms. */
export function humanDuration(minutes: number): string {
  const hours = Math.round(minutes / 60)
  const days = Math.floor(hours / 24)
  const rest = hours % 24
  if (days === 0) return `${hours} saat`
  return rest === 0 ? `${days} gün` : `${days} gün ${rest} saat`
}
