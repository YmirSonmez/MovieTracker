import { useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Cake, Eye, MapPin, Sparkles, Star } from 'lucide-react'
import { queries, useQuery } from '@/services'
import { useLibraryStore } from '@/store/libraryStore'
import { useSeenIds } from '@/hooks/useSeenFilter'
import { useTasteProfile } from '@/hooks/useRecommendations'
import { useRatingsStore } from '@/store/ratingsStore'
import { quickMatch } from '@/utils/match'
import { DetailLink } from '@/components/media/DetailLink'
import { cn } from '@/utils/cn'
import { Avatar, ErrorState, PosterCardSkeleton, Skeleton } from '@/components/ui'
import { MediaCard } from '@/components/media/MediaCard'
import type { PersonCredit } from '@/types/media'

type Tab = 'all' | 'cast' | 'crew'
type Sort = 'popular' | 'forYou' | 'newest' | 'rating'

const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

function age(birthday: string, until?: string | null): number {
  const b = new Date(birthday)
  const end = until ? new Date(until) : new Date()
  let years = end.getFullYear() - b.getFullYear()
  if (end.getMonth() < b.getMonth() || (end.getMonth() === b.getMonth() && end.getDate() < b.getDate())) years -= 1
  return years
}

/** One entry per title (a director who also acted shows once, with both roles). */
function mergeCredits(credits: PersonCredit[]): PersonCredit[] {
  const byId = new Map<string, PersonCredit>()
  for (const c of credits) {
    const existing = byId.get(c.media.id)
    if (!existing) byId.set(c.media.id, { ...c })
    else if (c.role && !existing.role.split(' · ').includes(c.role)) existing.role = [existing.role, c.role].filter(Boolean).join(' · ')
  }
  return [...byId.values()]
}

export function PersonPage() {
  const { personId = '' } = useParams()
  const { data: person, error, isLoading, refetch } = useQuery(queries.personDetail(personId))
  const seen = useSeenIds()
  const entries = useLibraryStore((s) => s.entries)
  const [tab, setTab] = useState<Tab>('all')
  const [sort, setSort] = useState<Sort>('popular')
  const [bioOpen, setBioOpen] = useState(false)
  const profile = useTasteProfile()
  const ratings = useRatingsStore((s) => s.ratings)
  const matchOf = useMemo(() => {
    const cache = new Map<string, number>()
    return (c: PersonCredit) => {
      let m = cache.get(c.media.id)
      if (m === undefined) {
        m = quickMatch(c.media, profile) ?? 0
        cache.set(c.media.id, m)
      }
      return m
    }
  }, [profile])

  const counts = useMemo(() => {
    const credits = person?.credits ?? []
    return { cast: mergeCredits(credits.filter((c) => c.kind === 'cast')).length, crew: mergeCredits(credits.filter((c) => c.kind === 'crew')).length }
  }, [person])

  const credits = useMemo(() => {
    if (!person) return []
    const list = mergeCredits(tab === 'all' ? person.credits : person.credits.filter((c) => c.kind === tab))
      // Talk shows and award broadcasts crowd out the real work.
      .filter((c) => c.media.posterPath || c.popularity > 5)
    if (sort === 'newest') return list.sort((a, b) => (b.media.year ?? 0) - (a.media.year ?? 0))
    if (sort === 'rating') return list.sort((a, b) => (b.media.voteAverage ?? 0) - (a.media.voteAverage ?? 0))
    if (sort === 'forYou') return list.sort((a, b) => Number(seen.has(a.media.id)) - Number(seen.has(b.media.id)) || matchOf(b) - matchOf(a))
    return list.sort((a, b) => b.popularity - a.popularity)
  }, [person, tab, sort, seen, matchOf])

  const seenCount = useMemo(() => mergeCredits(person?.credits ?? []).filter((c) => seen.has(c.media.id)).length, [person, seen])
  // The best-fitting thing of theirs you haven't seen - released, rated by
  // enough people, not already on a list.
  const nextPick = useMemo(() => {
    const options = mergeCredits(person?.credits ?? []).filter(
      (c) =>
        c.media.posterPath &&
        !seen.has(c.media.id) &&
        !entries[c.media.id] &&
        (c.media.voteAverage ?? 0) >= 6.5 &&
        (c.media.voteCount === undefined || c.media.voteCount >= 200) &&
        c.media.year !== null &&
        c.media.year <= new Date().getFullYear(),
    )
    let best: { credit: PersonCredit; match: number } | null = null
    for (const c of options) {
      const m = matchOf(c)
      if (m > 0 && (!best || m > best.match)) best = { credit: c, match: m }
    }
    return best
  }, [person, seen, entries, matchOf])
  const myAverage = useMemo(() => {
    const values = mergeCredits(person?.credits ?? [])
      .map((c) => ratings[c.media.id]?.value)
      .filter((v): v is number => v !== undefined)
    return values.length >= 2 ? values.reduce((a, b) => a + b, 0) / values.length : null
  }, [person, ratings])
  const planned = useMemo(() => mergeCredits(person?.credits ?? []).filter((c) => entries[c.media.id]?.status === 'planned').length, [person, entries])

  if (error) return <ErrorState onRetry={refetch} />
  if (isLoading || person === undefined) {
    return (
      <div className="flex flex-col gap-6 py-6">
        <div className="flex items-center gap-5">
          <Skeleton className="h-32 w-32 rounded-full" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <PosterCardSkeleton key={i} />
          ))}
        </div>
      </div>
    )
  }
  if (person === null) return <ErrorState title="Kişi bulunamadı" description="Bu kişiye ait bilgi yok." />

  const bio = person.biography.trim()
  const longBio = bio.length > 420

  return (
    <div className="flex flex-col gap-8 py-4 sm:py-6">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-8">
        <div className="mx-auto shrink-0 sm:mx-0">
          {person.profilePath ? (
            <img src={person.profilePath} alt="" className="h-48 w-36 rounded-lg object-cover shadow-2xl shadow-black/40 ring-1 ring-white/10 sm:h-60 sm:w-44" />
          ) : (
            <Avatar name={person.name} size="lg" className="h-32 w-32 text-3xl" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div>
            {person.knownForDepartment && (
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-accent">
                {person.knownForDepartment === 'Acting' ? 'Oyuncu' : person.knownForDepartment === 'Directing' ? 'Yönetmen' : person.knownForDepartment === 'Writing' ? 'Senarist' : person.knownForDepartment}
              </p>
            )}
            <h1 className="text-3xl font-extrabold tracking-tight text-text sm:text-4xl">{person.name}</h1>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-muted">
            {person.birthday && (
              <span className="flex items-center gap-1.5">
                <Cake className="h-4 w-4 text-text-subtle" />
                {dateFmt.format(new Date(person.birthday))}
                {person.deathday ? ` – ${dateFmt.format(new Date(person.deathday))}` : ''} ({age(person.birthday, person.deathday)})
              </span>
            )}
            {person.placeOfBirth && (
              <span className="flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-text-subtle" /> {person.placeOfBirth}
              </span>
            )}
          </div>
          {seenCount + planned > 0 && (
            <p className="flex w-fit items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent">
              <Eye className="h-3.5 w-3.5" />
              {seenCount > 0 && `${seenCount} yapımını izledin`}
              {seenCount > 0 && planned > 0 && ' · '}
              {planned > 0 && `${planned} tanesi listende`}
              {myAverage !== null && (
                <>
                  <span aria-hidden="true" className="opacity-50">·</span>
                  <Star className="h-3 w-3" fill="currentColor" />
                  <span>ortalama {myAverage.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} verdin</span>
                </>
              )}
            </p>
          )}
          {nextPick && (
            <DetailLink
              mediaId={nextPick.credit.media.id}
              mediaType={nextPick.credit.media.mediaType}
              className="group flex w-fit max-w-full items-center gap-3 rounded-lg border border-border/70 bg-surface/60 p-2 pr-4 transition-colors hover:border-accent/40"
            >
              <img
                src={nextPick.credit.media.posterPath!.replace('/t/p/w500/', '/t/p/w185/')}
                alt=""
                className="h-14 w-10 shrink-0 rounded-sm object-cover"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1 text-[11px] font-medium text-accent">
                  <Sparkles className="h-3 w-3" /> {seenCount > 0 ? 'Sıradaki önerim' : 'Buradan başla'}
                </span>
                <span className="block truncate text-sm font-semibold text-text group-hover:text-accent">{nextPick.credit.media.title}</span>
                <span className="block text-xs text-text-subtle">
                  {nextPick.credit.media.year} · <span className="font-mono">%{nextPick.match}</span> uyum
                </span>
              </span>
            </DetailLink>
          )}
          {bio && (
            <div className="max-w-3xl">
              <p className={cn('whitespace-pre-line text-sm leading-relaxed text-text-muted', !bioOpen && longBio && 'line-clamp-5')}>{bio}</p>
              {longBio && (
                <button type="button" onClick={() => setBioOpen((v) => !v)} className="mt-1 text-sm font-medium text-accent hover:underline">
                  {bioOpen ? 'Daha az' : 'Devamını oku'}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-1.5">
            {(
              [
                ['all', 'Tümü', counts.cast + counts.crew],
                ['cast', 'Oyunculuk', counts.cast],
                ['crew', 'Ekip', counts.crew],
              ] as const
            )
              .filter(([key, , n]) => key === 'all' || n > 0)
              .map(([key, label, n]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={cn(
                    'rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors',
                    tab === key ? 'bg-accent text-accent-foreground' : 'bg-surface-2 text-text-muted hover:text-text',
                  )}
                >
                  {label} <span className="font-mono text-xs opacity-70">{n}</span>
                </button>
              ))}
          </div>
          <div className="flex gap-1 rounded-full border border-border p-0.5 text-xs">
            {(
              [
                ['popular', 'Popüler'],
                ['forYou', 'Bana göre'],
                ['newest', 'En yeni'],
                ['rating', 'Puan'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setSort(key)}
                className={cn('rounded-full px-3 py-1 font-medium transition-colors', sort === key ? 'bg-surface-2 text-text' : 'text-text-subtle hover:text-text')}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {credits.slice(0, 120).map((c) => (
            <MediaCard
              key={c.media.id}
              summary={c.media}
              subtitle={
                <p className="truncate text-xs text-text-subtle">
                  {c.media.year ?? '—'}
                  {c.role && ` · ${c.role}`}
                </p>
              }
            />
          ))}
        </div>
      </section>
    </div>
  )
}
