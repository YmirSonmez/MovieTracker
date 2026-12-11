import { useEffect, useMemo, useRef, useState } from 'react'
import { fetchQuery, useQuery, type QueryDef } from '@/services/queryCache'
import type { MediaSummary } from '@/types/media'

/** Pages 2+ of each list ("Daha Fazla Yükle"), remembered for the session:
 * coming back to a list shows everything that was loaded before, at the
 * same length - which is also what lets the scroll position be restored. */
const extraPages = new Map<string, MediaSummary[][]>()

/** With a filter hiding titles, keep fetching on our own until at least
 * this many are visible - a page of 20 that's mostly watched shouldn't
 * leave the screen near-empty with a "load more" button. */
const MIN_VISIBLE = 18
/** ...but never chain more than this many pages without the user asking. */
const MAX_AUTO_PAGES = 4

function dedupe(items: MediaSummary[]): MediaSummary[] {
  const seen = new Set<string>()
  return items.filter((item) => !seen.has(item.id) && seen.add(item.id))
}

interface PagedListOptions {
  /** Drops items before they're shown (e.g. already-watched titles). */
  filter?: (items: MediaSummary[]) => MediaSummary[]
}

/**
 * A "load more" list on top of the query cache: page 1 is a cached query
 * (instant when seen before, refreshed in the background), later pages are
 * fetched through the same cache and appended.
 */
export function usePagedList(listKey: string | null, pageQuery: (page: number) => QueryDef<MediaSummary[]>, options: PagedListOptions = {}) {
  const first = useQuery(listKey ? pageQuery(1) : null)
  const [more, setMore] = useState<MediaSummary[][]>(() => (listKey ? (extraPages.get(listKey) ?? []) : []))
  const [trackedKey, setTrackedKey] = useState(listKey)
  const [loadingMore, setLoadingMore] = useState(false)
  const autoPages = useRef(0)
  const pageQueryRef = useRef(pageQuery)
  pageQueryRef.current = pageQuery

  // A different list in the same component (a filter changed): start over
  // from whatever this session already loaded for that one.
  if (trackedKey !== listKey) {
    setTrackedKey(listKey)
    setMore(listKey ? (extraPages.get(listKey) ?? []) : [])
    autoPages.current = 0
  }

  const pages = useMemo(() => (first.data ? [first.data, ...more] : []), [first.data, more])
  const lastPage = pages[pages.length - 1]
  const hasMore = Boolean(lastPage && lastPage.length > 0)
  const all = useMemo(() => dedupe(pages.flat()), [pages])
  const { filter } = options
  const items = useMemo(() => (filter ? filter(all) : all), [all, filter])

  const loadingRef = useRef(false)
  async function loadMore() {
    if (!listKey || loadingRef.current) return
    loadingRef.current = true
    setLoadingMore(true)
    const key = listKey
    try {
      const loaded = extraPages.get(key) ?? more
      const page = await fetchQuery(pageQueryRef.current(loaded.length + 2))
      const next = [...loaded, page]
      extraPages.set(key, next)
      setMore(next)
    } catch {
      // Existing results stay; the button stays so the user can try again.
    } finally {
      loadingRef.current = false
      setLoadingMore(false)
    }
  }

  const tooFew = Boolean(first.data) && items.length < MIN_VISIBLE && hasMore
  useEffect(() => {
    if (!tooFew || loadingMore || autoPages.current >= MAX_AUTO_PAGES) return
    autoPages.current += 1
    void loadMore()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- loadMore reads refs; re-run only when the shortfall changes
  }, [tooFew, loadingMore, listKey])

  return {
    items,
    /** How many loaded titles the filter hid. */
    hiddenCount: all.length - items.length,
    isLoading: first.isLoading,
    error: first.error,
    refetch: first.refetch,
    hasMore,
    loadMore,
    loadingMore,
  }
}
