import { useEffect, useRef } from 'react'
import { Button } from '@/components/ui'

interface LoadMoreTriggerProps {
  hasMore: boolean
  loading: boolean
  onLoadMore: () => void
}

/** Loads the next page on its own as the end of the list nears the screen
 * (infinite scroll), with the button kept as a fallback and for keyboard
 * users. */
export function LoadMoreTrigger({ hasMore, loading, onLoadMore }: LoadMoreTriggerProps) {
  const ref = useRef<HTMLDivElement>(null)
  const callback = useRef(onLoadMore)
  callback.current = onLoadMore

  useEffect(() => {
    const el = ref.current
    if (!el || !hasMore || loading) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) callback.current()
      },
      { rootMargin: '800px 0px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, loading])

  if (!hasMore) return null
  return (
    <div ref={ref} className="flex justify-center py-2">
      <Button variant="outline" onClick={onLoadMore} loading={loading} disabled={loading}>
        Daha Fazla Yükle
      </Button>
    </div>
  )
}
