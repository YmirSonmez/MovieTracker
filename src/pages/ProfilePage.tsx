import { useMemo, useState } from 'react'
import { BarChart3, Check, Clapperboard, Film, Pencil, Sparkles, Star, Timer } from 'lucide-react'
import { useProfileStore } from '@/store/profileStore'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { computeQuickStats, formatWatchTime, getGenreDistribution } from '@/utils/stats'
import { computeStreaks } from '@/utils/streaks'
import { useListsStore } from '@/store/listsStore'
import { Achievements, type AchievementInput } from '@/components/profile/Achievements'
import { toast } from '@/store/toastStore'
import { ALL_GENRES_DEDUPED } from '@/data/genres'
import { Avatar, Button, Card, Input } from '@/components/ui'
import { StatCard } from '@/components/stats/StatCard'
import { MediaRail } from '@/components/media/MediaRail'
import { ProfileNotes } from '@/components/profile/ProfileNotes'
import { cn } from '@/utils/cn'
import type { MediaSummary } from '@/types/media'

const AVATAR_OPTIONS = ['🎬', '🍿', '🎥', '📺', '🎞️', '🕶️', '👾', '🤖', '🦇', '🐉', '🧙', '🚀']

export function ProfilePage() {
  const profile = useProfileStore((s) => s.profile)
  const updateProfile = useProfileStore((s) => s.updateProfile)
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const reviews = useRatingsStore((s) => s.reviews)
  const listsCount = useListsStore((s) => s.lists.length)
  const mediaCache = useMediaCacheStore((s) => s.items)

  const [editingName, setEditingName] = useState(false)
  const [nameDraft, setNameDraft] = useState(profile.displayName)
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false)

  const stats = useMemo(
    () => computeQuickStats({ entries, watchRecords, episodeProgress, ratings }),
    [entries, watchRecords, episodeProgress, ratings],
  )

  const favoriteTitles = useMemo(
    () =>
      Object.values(entries)
        .filter((e) => e.isFavorite)
        .map((e) => mediaCache[e.mediaId])
        .filter((s): s is MediaSummary => Boolean(s)),
    [entries, mediaCache],
  )

  const watchedSummaries = useMemo(() => {
    const ids = new Set<string>()
    for (const e of Object.values(entries)) if (e.status === 'completed' || e.status === 'watching') ids.add(e.mediaId)
    for (const r of watchRecords) ids.add(r.mediaId)
    return [...ids].map((id) => mediaCache[id]).filter((s): s is MediaSummary => Boolean(s))
  }, [entries, watchRecords, mediaCache])

  const genreDist = useMemo(() => getGenreDistribution(watchedSummaries), [watchedSummaries])

  const achievementInput = useMemo<AchievementInput>(() => {
    const days = new Set<string>()
    let lateNight = 0
    const add = (iso: string) => {
      const d = new Date(iso)
      days.add(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)
      if (d.getHours() < 5) lateNight++
    }
    for (const r of watchRecords) add(r.watchedAt)
    for (const p of episodeProgress) if (p.watched && p.watchedAt) add(p.watchedAt)
    const all = Object.values(entries)
    return {
      movies: stats.moviesWatched,
      episodes: stats.episodesWatched,
      showsCompleted: all.filter((e) => e.mediaType === 'tv' && e.status === 'completed').length,
      reviews: Object.keys(reviews).length,
      favorites: all.filter((e) => e.isFavorite).length,
      rewatches: watchRecords.filter((r) => r.isRewatch).length,
      genres: genreDist.length,
      longestStreak: computeStreaks(days).longest,
      lateNight,
      lists: listsCount,
    }
  }, [watchRecords, episodeProgress, entries, stats, reviews, genreDist.length, listsCount])

  const heroBackdrops = useMemo(
    () => [...favoriteTitles, ...watchedSummaries].map((s) => s.backdropPath).filter((b): b is string => Boolean(b)).slice(0, 3),
    [favoriteTitles, watchedSummaries],
  )

  function adoptGenresFromHistory() {
    const top = genreDist.slice(0, 5).map((g) => g.id)
    updateProfile({ favoriteGenreIds: top })
    toast({ title: 'Favori türler güncellendi', description: genreDist.slice(0, 5).map((g) => g.name).join(', '), variant: 'success' })
  }

  function toggleGenre(id: number) {
    const current = profile.favoriteGenreIds
    const next = current.includes(id) ? current.filter((g) => g !== id) : [...current, id]
    updateProfile({ favoriteGenreIds: next })
  }

  return (
    <div className="flex flex-col gap-8 py-6">
      <Card className="relative flex flex-col items-center gap-4 p-6 text-center sm:flex-row sm:p-8 sm:text-left">
        {heroBackdrops.length > 0 && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-3 overflow-hidden rounded-[inherit] opacity-25">
            {heroBackdrops.map((b) => (
              <img key={b} src={b} alt="" className="h-full w-full object-cover" />
            ))}
          </div>
        )}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-r from-surface via-surface/85 to-surface/50" />
        <div className="relative z-10">
          <Avatar name={profile.displayName} emoji={profile.avatarEmoji} size="lg" className="h-20 w-20 text-3xl" />
          <button
            type="button"
            onClick={() => setAvatarPickerOpen((v) => !v)}
            aria-label="Avatarı değiştir"
            className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-accent-foreground"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          {avatarPickerOpen && (
            <div className="absolute left-1/2 top-full z-10 mt-2 flex w-56 -translate-x-1/2 flex-wrap gap-1 rounded-md border border-border bg-surface p-2 shadow-2xl">
              {AVATAR_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    updateProfile({ avatarEmoji: emoji })
                    setAvatarPickerOpen(false)
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-sm text-xl hover:bg-surface-2"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="relative min-w-0 flex-1">
          {editingName ? (
            <div className="flex items-center gap-2">
              <Input value={nameDraft} onChange={(e) => setNameDraft(e.target.value)} aria-label="Görünen ad" className="max-w-xs" />
              <Button
                size="sm"
                onClick={() => {
                  updateProfile({ displayName: nameDraft.trim() || profile.displayName })
                  setEditingName(false)
                }}
              >
                Kaydet
              </Button>
            </div>
          ) : (
            <button type="button" onClick={() => setEditingName(true)} className="group flex items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">{profile.displayName}</h1>
              <Pencil className="h-3.5 w-3.5 text-text-subtle opacity-100 lg:opacity-0 lg:group-hover:opacity-100" />
            </button>
          )}
          <p className="mt-1 text-sm text-text-subtle">
            {new Date(profile.joinedAt).toLocaleDateString('tr-TR', { year: 'numeric', month: 'long' })} tarihinden beri üye
          </p>
          {genreDist.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {genreDist.slice(0, 3).map((g) => (
                <span key={g.id} className="rounded-full border border-border bg-surface-2/70 px-2.5 py-0.5 text-xs font-medium text-text-muted backdrop-blur">
                  {g.name} sever
                </span>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <StatCard label="Film" value={stats.moviesWatched} icon={Clapperboard} />
        <StatCard label="Dizi" value={stats.showsInProgressOrCompleted} icon={Film} />
        <StatCard label="Bölüm" value={stats.episodesWatched} icon={BarChart3} />
        <StatCard label="Süre" value={formatWatchTime(stats.totalWatchMinutes)} icon={Timer} />
        <StatCard label="Ort. puan" value={stats.averageRating ? stats.averageRating.toFixed(1) : '—'} icon={Star} />
      </div>

      <Achievements input={achievementInput} />

      {genreDist.length > 0 && (
        <section className="flex flex-col gap-3">
          <div>
            <h2 className="text-lg font-semibold text-text">Zevk Profilin</h2>
            <p className="text-sm text-text-subtle">İzlediklerine göre en çok tercih ettiğin türler.</p>
          </div>
          <Card className="flex flex-col gap-2.5 p-4">
            {genreDist.slice(0, 6).map((g, i) => (
              <div key={g.id} className="flex items-center gap-3 text-sm">
                <span className="w-28 shrink-0 truncate text-text-muted">{g.name}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: `${(g.count / genreDist[0].count) * 100}%`, opacity: 1 - i * 0.12 }}
                  />
                </div>
                <span className="w-10 shrink-0 text-right font-mono text-xs text-text-subtle">%{g.percent}</span>
              </div>
            ))}
          </Card>
        </section>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-text">Favori Türlerin</h2>
            <p className="text-sm text-text-subtle">Anasayfadaki önerileri kişiselleştirmek için seç.</p>
          </div>
          {genreDist.length >= 3 && (
            <Button size="sm" variant="outline" onClick={adoptGenresFromHistory}>
              <Sparkles className="h-3.5 w-3.5" /> Geçmişime göre seç
            </Button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_GENRES_DEDUPED.map((genre) => {
            const active = profile.favoriteGenreIds.includes(genre.id)
            return (
              <button
                key={genre.id}
                type="button"
                onClick={() => toggleGenre(genre.id)}
                className={cn(
                  'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                  active ? 'bg-accent text-accent-foreground' : 'bg-surface-2 text-text-muted hover:text-text',
                )}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                {genre.name}
              </button>
            )
          })}
        </div>
      </section>

      <MediaRail title="Favori Yapımların" items={favoriteTitles} />

      <ProfileNotes />
    </div>
  )
}
