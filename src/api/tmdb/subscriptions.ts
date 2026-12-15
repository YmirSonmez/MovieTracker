import { tmdbFetch } from './client'
import { mapProviders } from './mappers'
import type { TMDBProvider, TMDBWatchProviders } from './types'

export async function platforms() {
  const lists = await Promise.all(['movie', 'tv'].map(type =>
    tmdbFetch<{ results: TMDBProvider[] }>(`/watch/providers/${type}`, { watch_region: 'TR' })))
  const providers = lists.flatMap(list => list.results)
  return mapProviders([...new Map(providers.map(p => [p.provider_id, p])).values()])
}

export async function subscriptions(id: string, signal: AbortSignal) {
  if (!/^(movie|tv)-\d+$/.test(id)) return []
  const data = await tmdbFetch<TMDBWatchProviders>('/' + id.replace('-', '/') + '/watch/providers', {}, signal)
  return mapProviders(data.results?.TR?.flatrate)
}
