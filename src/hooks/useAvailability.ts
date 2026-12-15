import { useEffect, useState } from 'react'
import { subscriptions } from '@/api/tmdb/subscriptions'
import type { WatchProvider } from '@/types/media'

// Reuse recent results when navigating back from a detail page.
const cache = new Map<string, { at: number; providers: WatchProvider[] }>()

export function useAvailability(ids: string[], enabled: boolean) {
  const [results, setResults] = useState<Record<string, WatchProvider[] | null>>({})
  const [attempt, retry] = useState(0)
  const key = enabled ? JSON.stringify(ids.slice().sort()) : '[]'
  useEffect(() => {
    const queue: string[] = JSON.parse(key)
    const controller = new AbortController()
    const { signal } = controller
    const initial: typeof results = {}
    const pending = queue.filter(id => {
      const hit = cache.get(id)
      if (!hit || Date.now() - hit.at > 3600000) return true
      initial[id] = hit.providers
      return false
    })
    setResults(initial)
    async function worker() {
      while (!signal.aborted) {
        const id = pending.shift()
        if (!id) return
        try {
          const providers = await subscriptions(id, signal)
          if (signal.aborted) return
          cache.set(id, { at: Date.now(), providers })
          setResults(prev => ({ ...prev, [id]: providers }))
        } catch {
          if (signal.aborted) return
          setResults(prev => ({ ...prev, [id]: null }))
        }
        await new Promise(resolve => setTimeout(resolve, 250))
      }
    }
    for (let i = 0; i < 3; i++) void worker()
    return () => controller.abort()
  }, [key, attempt])
  return {
    results,
    remaining: ids.filter(id => results[id] === undefined).length,
    failed: ids.filter(id => results[id] === null).length,
    retry: () => retry(n => n + 1),
  }
}
