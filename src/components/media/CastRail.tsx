import { memo } from 'react'
import { Link } from 'react-router-dom'
import { Avatar } from '@/components/ui'
import { ROUTES } from '@/utils/routes'
import type { CastMember, CrewMember } from '@/types/media'

const KEY_JOBS: Record<string, string> = { Director: 'Yönetmen', Creator: 'Yaratıcı', Screenplay: 'Senarist', Writer: 'Yazar', Novel: 'Roman' }

export const CastRail = memo(function CastRail({ cast, crew = [] }: { cast: CastMember[]; crew?: CrewMember[] }) {
  // The people behind it first (director, writer), then the cast.
  const keyCrew = crew.filter((c, i) => KEY_JOBS[c.job] && crew.findIndex((x) => x.id === c.id) === i).slice(0, 3)
  const people = [
    ...keyCrew.map((c) => ({ id: c.id, name: c.name, profilePath: c.profilePath, role: KEY_JOBS[c.job], crew: true })),
    ...cast.slice(0, 15).map((c) => ({ id: c.id, name: c.name, profilePath: c.profilePath, role: c.character, crew: false })),
  ]
  if (people.length === 0) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold tracking-tight text-text sm:text-xl">Oyuncular ve ekip</h2>
      <div className="rail-scroll rail-fade -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
        {people.map((person) => (
          <Link
            key={`${person.id}-${person.crew}`}
            to={ROUTES.person(person.id)}
            className="group flex w-24 shrink-0 flex-col items-center gap-2 rounded-md p-1 text-center transition-colors hover:bg-surface-2/60"
          >
            <span className="rounded-full ring-2 ring-transparent transition-all group-hover:ring-accent/60">
              <Avatar name={person.name} imageUrl={person.profilePath} size="lg" />
            </span>
            <span className="w-full">
              <span className="block truncate text-xs font-medium text-text group-hover:text-accent">{person.name}</span>
              <span className={`block truncate text-[11px] ${person.crew ? 'font-medium text-accent/80' : 'text-text-subtle'}`}>{person.role}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
})
