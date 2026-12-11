import { isLiveDataConfigured } from '@/api/tmdb/client'
import { fetchPersonDetail } from '@/api/tmdb/personApi'
import { ALL_DETAILS } from '@/data/catalog'
import { toSummary } from '@/utils/media'
import type { Person, PersonCredit, PersonDetail } from '@/types/media'
import type { PeopleService } from './types'

/** A person page from the bundled demo catalog: who they are and which of
 * its titles they appear in. */
function demoPerson(personId: string): PersonDetail | null {
  let person: Person | null = null
  const credits: PersonCredit[] = []
  for (const detail of ALL_DETAILS) {
    const cast = detail.cast.find((c) => c.id === personId)
    const crew = [...detail.crew, ...('director' in detail && detail.director ? [detail.director] : [])].find((c) => c.id === personId)
    if (cast) credits.push({ media: toSummary(detail), role: cast.character, kind: 'cast', popularity: detail.voteAverage ?? 0 })
    if (crew) credits.push({ media: toSummary(detail), role: crew.job === 'Director' ? 'Yönetmen' : crew.job, kind: 'crew', popularity: detail.voteAverage ?? 0 })
    person ??= cast ?? crew ?? null
  }
  if (!person) return null
  return { ...person, biography: '', birthday: null, deathday: null, placeOfBirth: null, credits }
}

export const peopleService: PeopleService = {
  async getPersonDetail(personId) {
    if (personId.startsWith('person-demo-') || !isLiveDataConfigured()) return demoPerson(personId)
    return fetchPersonDetail(personId)
  },
}
