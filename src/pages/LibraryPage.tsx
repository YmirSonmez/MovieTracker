import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Search, X } from 'lucide-react'
import { genreName } from '@/data/genres'
import { matchesSearch } from '@/utils/text'
import { LoadMoreTrigger } from '@/components/media/LoadMoreTrigger'
import { useLibraryStore } from '@/store/libraryStore'
import { useRatingsStore } from '@/store/ratingsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { getLastActivityMap } from '@/utils/activity'
import { Button, EmptyState, Input, Select, Tabs, TabsList, TabsTrigger } from '@/components/ui'
import { MediaGrid } from '@/components/media/MediaGrid'
import { MediaListRow } from '@/components/media/MediaListRow'
import { ROUTES } from '@/utils/routes'
import { Library as LibraryIcon } from 'lucide-react'
import type { LibraryEntry, WatchStatus } from '@/types/watch'
import type { MediaSummary } from '@/types/media'

type TabKey = 'all' | 'movie' | 'tv' | 'watching' | 'completed' | 'planned' | 'dropped' | 'favorites'
type SortKey = 'addedDesc' | 'watchedDesc' | 'alpha' | 'releaseDesc' | 'ratingDesc' | 'runtimeDesc'
const SORT_KEYS: SortKey[] = ['addedDesc', 'watchedDesc', 'alpha', 'releaseDesc', 'ratingDesc', 'runtimeDesc']
/** Cards rendered at a time; more mount as the end comes into view. */
const PAGE = 60

const TABS: { value: TabKey; label: string }[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'movie', label: 'Filmler' },
  { value: 'tv', label: 'Diziler' },
  { value: 'watching', label: 'İzleniyor' },
  { value: 'completed', label: 'Tamamlandı' },
  { value: 'planned', label: 'Planlandı' },
  { value: 'dropped', label: 'Bırakıldı' },
  { value: 'favorites', label: 'Favoriler' },
]

function matchesTab(entry: LibraryEntry, tab: TabKey): boolean {
  if (tab === 'all') return true
  if (tab === 'movie' || tab === 'tv') return entry.mediaType === tab
  if (tab === 'favorites') return entry.isFavorite
  return entry.status === tab
}

export function LibraryPage() {
  const entries = useLibraryStore((s) => s.entries)
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const episodeProgress = useLibraryStore((s) => s.episodeProgress)
  const ratings = useRatingsStore((s) => s.ratings)
  const mediaCache = useMediaCacheStore((s) => s.items)

  // Tab, sort, genre and search live in the URL: opening a title and coming
  // back returns to exactly the same view. The grid/list choice is a
  // lasting preference instead.
  const [params, setParams] = useSearchParams()
  const tab = (TABS.some((t) => t.value === params.get('tab')) ? params.get('tab') : 'all') as TabKey
  const sort = (SORT_KEYS.includes(params.get('sort') as SortKey) ? params.get('sort') : 'addedDesc') as SortKey
  const genre = params.get('genre') ?? 'all'
  const query = params.get('q') ?? ''
  const setParam = (key: string, value: string, fallback: string) => {
    const next = new URLSearchParams(params)
    if (value === fallback) next.delete(key)
    else next.set(key, value)
    setParams(next, { replace: true })
  }
  const setTab = (v: TabKey) => setParam('tab', v, 'all')
  const setSort = (v: SortKey) => setParam('sort', v, 'addedDesc')
  const [view, setViewState] = useState<'grid' | 'list'>(() => (localStorage.getItem('mt:library-view') === 'list' ? 'list' : 'grid'))
  const setView = (v: 'grid' | 'list') => {
    localStorage.setItem('mt:library-view', v)
    setViewState(v)
  }
  const [limit, setLimit] = useState(PAGE)

  const allEntries = useMemo(() => Object.values(entries), [entries])
  const movieCount = allEntries.filter((e) => e.mediaType === 'movie').length
  const showCount = allEntries.filter((e) => e.mediaType === 'tv').length

  const activityMap = useMemo(() => getLastActivityMap(watchRecords, episodeProgress), [watchRecords, episodeProgress])

  const tabCounts = useMemo(() => {
    const counts = {} as Record<TabKey, number>
    for (const t of TABS) counts[t.value] = allEntries.filter((e) => matchesTab(e, t.value)).length
    return counts
  }, [allEntries])

  const genres = useMemo(() => {
    const count = new Map<number, number>()
    for (const e of allEntries) for (const g of mediaCache[e.mediaId]?.genreIds ?? []) count.set(g, (count.get(g) ?? 0) + 1)
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)
  }, [allEntries, mediaCache])

  const filtered = useMemo(() => {
    const q = query.trim()
    const list = allEntries
      .filter((e) => matchesTab(e, tab))
      .map((entry) => ({ entry, summary: mediaCache[entry.mediaId] }))
      .filter((row): row is { entry: LibraryEntry; summary: MediaSummary } => Boolean(row.summary))
      .filter((row) => genre === 'all' || row.summary.genreIds.includes(Number(genre)))
      .filter(
        (row) =>
          !q ||
          matchesSearch(row.summary.title, q) ||
          matchesSearch(row.summary.originalTitle, q),
      )

    const withSortKey = list.map((row) => ({
      ...row,
      rating: ratings[row.entry.mediaId]?.value ?? 0,
      watchedAt: activityMap.get(row.entry.mediaId) ?? '',
    }))

    withSortKey.sort((a, b) => {
      switch (sort) {
        case 'alpha':
          return a.summary.title.localeCompare(b.summary.title, 'tr')
        case 'releaseDesc':
          return (b.summary.year ?? 0) - (a.summary.year ?? 0)
        case 'ratingDesc':
          return b.rating - a.rating
        case 'runtimeDesc':
          return (b.summary.runtimeMinutes ?? 0) - (a.summary.runtimeMinutes ?? 0)
        case 'watchedDesc':
          return b.watchedAt.localeCompare(a.watchedAt)
        default:
          return b.entry.addedAt.localeCompare(a.entry.addedAt)
      }
    })

    return withSortKey
  }, [allEntries, tab, sort, genre, query, mediaCache, ratings, activityMap])
  const visible = filtered.slice(0, limit)

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">Kitaplığım</h1>
          <p className="text-sm text-text-subtle">
            {allEntries.length} içerik · {movieCount} film · {showCount} dizi
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            size="sm"
            value={sort}
            onValueChange={(v) => setSort(v as SortKey)}
            options={[
              { value: 'addedDesc', label: 'Son Eklenen' },
              { value: 'watchedDesc', label: 'Son İzlenen' },
              { value: 'alpha', label: 'Alfabetik' },
              { value: 'releaseDesc', label: 'Yayın Tarihi' },
              { value: 'ratingDesc', label: 'Puanım' },
              { value: 'runtimeDesc', label: 'Süre' },
            ]}
          />
          <div className="flex items-center rounded-full border border-border p-1">
            <button
              type="button"
              aria-label="Izgara görünümü"
              onClick={() => setView('grid')}
              className={`rounded-full p-1.5 ${view === 'grid' ? 'bg-accent text-accent-foreground' : 'text-text-subtle'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Liste görünümü"
              onClick={() => setView('list')}
              className={`rounded-full p-1.5 ${view === 'list' ? 'bg-accent text-accent-foreground' : 'text-text-subtle'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="no-scrollbar -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <Tabs value={tab} onValueChange={(v) => setTab(v as TabKey)}>
          <TabsList className="sm:flex-wrap">
            {TABS.filter((t) => t.value === 'all' || tabCounts[t.value] > 0).map((t) => (
              <TabsTrigger key={t.value} value={t.value} className="whitespace-nowrap">
                {t.label} <span className="ml-1 font-mono text-[10px] opacity-60">{tabCounts[t.value]}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
          <Input
            value={query}
            onChange={(e) => setParam('q', e.target.value, '')}
            placeholder="Kitaplığında ara…"
            aria-label="Kitaplığında ara"
            className="h-10 pl-10 pr-9"
          />
          {query && (
            <button
              type="button"
              aria-label="Aramayı temizle"
              onClick={() => setParam('q', '', '')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-subtle hover:text-text"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {genres.length > 1 && (
          <Select
            size="sm"
            ariaLabel="Tür"
            value={genre}
            onValueChange={(v) => setParam('genre', v, 'all')}
            options={[{ value: 'all', label: 'Tüm türler' }, ...genres.map((g) => ({ value: String(g), label: genreName(g) }))]}
          />
        )}
        {(query || genre !== 'all') && (
          <span className="text-xs text-text-subtle">{filtered.length} sonuç</span>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={LibraryIcon}
          title={query || genre !== 'all' ? 'Eşleşen bir şey yok' : 'Burada henüz bir şey yok'}
          description={query || genre !== 'all' ? 'Aramayı ya da tür filtresini değiştirip tekrar dene.' : "Keşfet'ten bir film ya da dizi bulup kitaplığına ekleyebilirsin."}
          action={
            <Button asChild>
              <Link to={ROUTES.discover}>Keşfet</Link>
            </Button>
          }
        />
      ) : view === 'grid' ? (
        <MediaGrid items={visible.map((row) => row.summary)} />
      ) : (
        <div className="flex flex-col gap-1">
          {visible.map((row) => (
            <MediaListRow
              key={row.entry.id}
              summary={row.summary}
              status={row.entry.status as WatchStatus | undefined}
              isFavorite={row.entry.isFavorite}
              rating={row.rating}
            />
          ))}
        </div>
      )}
      {filtered.length > 0 && <LoadMoreTrigger hasMore={filtered.length > limit} loading={false} onLoadMore={() => setLimit((l) => l + PAGE)} />}
    </div>
  )
}
