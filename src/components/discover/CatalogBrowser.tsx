import { usePlatforms } from './Platforms'
import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { queries, useQuery, type QueryDef } from '@/services'
import { Button, ErrorState, RailSkeleton } from '@/components/ui'
import { MediaRail } from '@/components/media/MediaRail'
import { MediaGrid } from '@/components/media/MediaGrid'
import { usePagedList } from '@/hooks/usePagedList'
import { LoadMoreTrigger } from '@/components/media/LoadMoreTrigger'
import { useSeenFilter } from '@/hooks/useSeenFilter'
import { DiscoverFilters } from './DiscoverFilters'
import { MoodPicker } from './MoodPicker'
import { HideSeenToggle } from './HideSeenToggle'
import { Spotlight } from '@/components/media/Spotlight'
import { DEFAULT_FILTERS, toDiscoverParams, type FilterState } from './filterTypes'
import { ROUTES } from '@/utils/routes'
import type { MediaType, MediaSummary } from '@/types/media'

interface CatalogBrowserProps {
  title: string
  lockedType?: MediaType
}

const SORTS: FilterState['sort'][] = ['popularity', 'rating', 'year']

/** Filters live in the URL (?genre=18&year=2020...) rather than component
 * state, so opening a title and coming back returns to the same filtered
 * list instead of resetting it. */
function readFilters(params: URLSearchParams, lockedType?: MediaType): FilterState {
  const type = params.get('type')
  const sort = params.get('sort') as FilterState['sort'] | null
  return {
    type: lockedType ?? (type === 'movie' || type === 'tv' ? type : 'all'),
    genreId: params.get('genre') ?? DEFAULT_FILTERS.genreId,
    year: params.get('year') ?? DEFAULT_FILTERS.year,
    minRating: params.get('rating') ?? DEFAULT_FILTERS.minRating,
    sort: sort && SORTS.includes(sort) ? sort : DEFAULT_FILTERS.sort,
  }
}

function writeFilters(filters: FilterState, lockedType?: MediaType): URLSearchParams {
  const params = new URLSearchParams()
  if (!lockedType && filters.type !== DEFAULT_FILTERS.type) params.set('type', filters.type)
  if (filters.genreId !== DEFAULT_FILTERS.genreId) params.set('genre', filters.genreId)
  if (filters.year !== DEFAULT_FILTERS.year) params.set('year', filters.year)
  if (filters.minRating !== DEFAULT_FILTERS.minRating) params.set('rating', filters.minRating)
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set('sort', filters.sort)
  return params
}

/** Below this many visible titles (after hiding watched ones) a rail also
 * pulls in its list's next page. */
const RAIL_MIN_ITEMS = 12

/** One rail, loading on its own - each appears as soon as its own list is
 * ready (instantly when cached) instead of all waiting for the slowest. */
function QueryRail({ title, seeAllPath, pageQuery }: { title: string; seeAllPath: string; pageQuery: (page: number) => QueryDef<MediaSummary[]> }) {
  const filterSeen = useSeenFilter()
  const first = useQuery(pageQuery(1))
  const firstVisible = useMemo(() => (first.data ? filterSeen(first.data) : null), [first.data, filterSeen])
  const needsMore = Boolean(firstVisible && first.data && first.data.length > 0 && firstVisible.length < RAIL_MIN_ITEMS)
  const second = useQuery(needsMore ? pageQuery(2) : null)
  const items = useMemo(() => {
    if (!firstVisible) return []
    if (!second.data) return firstVisible
    const ids = new Set(firstVisible.map((i) => i.id))
    return [...firstVisible, ...filterSeen(second.data).filter((i) => !ids.has(i.id))]
  }, [firstVisible, second.data, filterSeen])

  if (first.isLoading) {
    return (
      <section className="flex flex-col gap-3" aria-busy="true">
        <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">{title}</h2>
        <RailSkeleton />
      </section>
    )
  }
  if (first.error) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">{title}</h2>
        <p className="flex items-center gap-3 text-sm text-text-muted">
          Yüklenemedi.
          <Button variant="outline" size="sm" onClick={first.refetch}>
            Tekrar dene
          </Button>
        </p>
      </section>
    )
  }
  return (
    <MediaRail
      title={title}
      seeAllPath={seeAllPath}
      items={items}
      emptyState={<p className="text-sm text-text-subtle">Bu listedekilerin hepsini izlemişsin.</p>}
    />
  )
}

/** The top unseen trending titles, as a banner above the rails. */
function CatalogSpotlight({ lockedType }: { lockedType?: MediaType }) {
  const filterSeen = useSeenFilter()
  const movies = useQuery(lockedType === 'tv' ? null : queries.movieList('trending'))
  const shows = useQuery(lockedType === 'movie' ? null : queries.tvList('trending'))
  const items = useMemo(() => {
    const m = filterSeen(movies.data ?? [])
    const t = filterSeen(shows.data ?? [])
    // Interleave so "Film + Dizi" really shows both.
    const out: MediaSummary[] = []
    for (let i = 0; i < Math.max(m.length, t.length); i++) {
      if (m[i]) out.push(m[i])
      if (t[i]) out.push(t[i])
    }
    return out
  }, [movies.data, shows.data, filterSeen])
  const label = lockedType === 'movie' ? 'Bu hafta trend film' : lockedType === 'tv' ? 'Bu hafta trend dizi' : 'Bu hafta trend'
  return <Spotlight items={items} eyebrow={label} />
}

export function CatalogBrowser({ title, lockedType }: CatalogBrowserProps) {
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = readFilters(searchParams, lockedType)
  const baseFilters: FilterState = { ...DEFAULT_FILTERS, type: lockedType ?? 'all' }
  const { controls, ids } = usePlatforms()
  const isFiltering = Boolean(ids) || JSON.stringify(filters) !== JSON.stringify(baseFilters)

  // The default (unfiltered) view shows the first page of each fixed TMDB
  // list; genre/year/rating filters need a real, paginated search instead.
  const params = { ...toDiscoverParams(filters), providerIds: ids }
  const filterSeen = useSeenFilter()
  const filtered = usePagedList(
    isFiltering ? `discover:${filters.type}:${JSON.stringify(params)}` : null,
    (page) => queries.discover(filters.type, params, page),
    { filter: filterSeen },
  )

  return (
    <div className="flex flex-col gap-8 py-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">{title}</h1>
          <HideSeenToggle hiddenCount={isFiltering ? filtered.hiddenCount : undefined} className="shrink-0" />
        </div>
        {controls}
        <DiscoverFilters value={filters} onChange={(next) => {
          const search = writeFilters(next, lockedType)
          if (ids && next !== DEFAULT_FILTERS) search.set('mine', '1')
          setSearchParams(search, { replace: true })
        }} />
      </div>

      {isFiltering ? (
        filtered.error ? (
          <ErrorState onRetry={filtered.refetch} />
        ) : filtered.isLoading ? (
          <RailSkeleton />
        ) : (
          <>
            <MediaGrid items={filtered.items} />
            <LoadMoreTrigger hasMore={filtered.hasMore} loading={filtered.loadingMore} onLoadMore={() => void filtered.loadMore()} />
          </>
        )
      ) : (
        <>
          <CatalogSpotlight lockedType={lockedType} />
          <MoodPicker
            lockedType={lockedType}
            onPick={(next) => {
              setSearchParams(writeFilters(next, lockedType))
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
          {lockedType !== 'tv' && (
            <>
              <QueryRail title="Bu Hafta Trend Filmler" seeAllPath={ROUTES.catalogList('movie', 'trending')} pageQuery={(p) => queries.movieList('trending', p)} />
              <QueryRail title="Popüler Filmler" seeAllPath={ROUTES.catalogList('movie', 'popular')} pageQuery={(p) => queries.movieList('popular', p)} />
              <QueryRail title="En Çok Beğenilen Filmler" seeAllPath={ROUTES.catalogList('movie', 'topRated')} pageQuery={(p) => queries.movieList('topRated', p)} />
              <QueryRail title="Yeni Vizyona Girenler" seeAllPath={ROUTES.catalogList('movie', 'nowPlaying')} pageQuery={(p) => queries.movieList('nowPlaying', p)} />
              <QueryRail title="Yakında" seeAllPath={ROUTES.catalogList('movie', 'upcoming')} pageQuery={(p) => queries.movieList('upcoming', p)} />
            </>
          )}
          {lockedType !== 'movie' && (
            <>
              <QueryRail title="Bu Hafta Trend Diziler" seeAllPath={ROUTES.catalogList('tv', 'trending')} pageQuery={(p) => queries.tvList('trending', p)} />
              <QueryRail title="Popüler Diziler" seeAllPath={ROUTES.catalogList('tv', 'popular')} pageQuery={(p) => queries.tvList('popular', p)} />
              <QueryRail title="En Çok Beğenilen Diziler" seeAllPath={ROUTES.catalogList('tv', 'topRated')} pageQuery={(p) => queries.tvList('topRated', p)} />
              <QueryRail title="Yayında Olanlar" seeAllPath={ROUTES.catalogList('tv', 'onTheAir')} pageQuery={(p) => queries.tvList('onTheAir', p)} />
            </>
          )}
        </>
      )}
    </div>
  )
}
