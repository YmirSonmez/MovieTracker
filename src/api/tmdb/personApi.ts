import { tmdbFetch } from './client'
import { mapPersonDetail } from './mappers'
import type { TMDBPersonDetail } from './types'
import type { PersonDetail } from '@/types/media'

export async function fetchPersonDetail(personId: string): Promise<PersonDetail> {
  const id = Number(personId.replace('person-', ''))
  const raw = await tmdbFetch<TMDBPersonDetail>(`/person/${id}`, { append_to_response: 'combined_credits' })
  // Many people have no Turkish biography - fall back to the English one.
  if (!raw.biography?.trim()) {
    try {
      const en = await tmdbFetch<Pick<TMDBPersonDetail, 'biography'>>(`/person/${id}`, { language: 'en-US' })
      raw.biography = en.biography ?? ''
    } catch {
      // Keep it empty.
    }
  }
  return mapPersonDetail(raw)
}
