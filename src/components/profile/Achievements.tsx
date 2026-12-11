import type { LucideIcon } from 'lucide-react'
import { Award, Clapperboard, Compass, Crown, Flame, Heart, Lock, MessageSquareText, Moon, Popcorn, RotateCcw, Tv } from 'lucide-react'
import { Card } from '@/components/ui'
import { cn } from '@/utils/cn'

export interface AchievementInput {
  movies: number
  episodes: number
  showsCompleted: number
  reviews: number
  favorites: number
  rewatches: number
  genres: number
  longestStreak: number
  lateNight: number
  lists: number
}

interface Achievement {
  id: string
  icon: LucideIcon
  title: string
  description: string
  value: number
  goal: number
}

function build(i: AchievementInput): Achievement[] {
  return [
    { id: 'first', icon: Popcorn, title: 'İlk Perde', description: 'İlk filmini izle', value: i.movies, goal: 1 },
    { id: 'cinephile', icon: Clapperboard, title: 'Sinefil', description: '50 film izle', value: i.movies, goal: 50 },
    { id: 'legend', icon: Crown, title: 'Efsane', description: '250 film izle', value: i.movies, goal: 250 },
    { id: 'binge', icon: Tv, title: 'Dizi Bağımlısı', description: '100 bölüm izle', value: i.episodes, goal: 100 },
    { id: 'finisher', icon: Award, title: 'Final Avcısı', description: '5 diziyi bitir', value: i.showsCompleted, goal: 5 },
    { id: 'streak', icon: Flame, title: 'Maratoncu', description: '7 gün üst üste izle', value: i.longestStreak, goal: 7 },
    { id: 'critic', icon: MessageSquareText, title: 'Eleştirmen', description: '10 inceleme yaz', value: i.reviews, goal: 10 },
    { id: 'explorer', icon: Compass, title: 'Tür Kaşifi', description: '12 farklı tür izle', value: i.genres, goal: 12 },
    { id: 'romantic', icon: Heart, title: 'Tutkulu', description: '10 favori seç', value: i.favorites, goal: 10 },
    { id: 'again', icon: RotateCcw, title: 'Bir Daha!', description: '3 kez tekrar izle', value: i.rewatches, goal: 3 },
    { id: 'owl', icon: Moon, title: 'Gece Kuşu', description: "Gece 00-05 arası 10 kez izle", value: i.lateNight, goal: 10 },
  ]
}

export function Achievements({ input }: { input: AchievementInput }) {
  const list = build(input)
  const unlocked = list.filter((a) => a.value >= a.goal).length

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-text">Rozetler</h2>
          <p className="text-sm text-text-subtle">
            {unlocked}/{list.length} rozet açıldı
          </p>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((a) => {
          const done = a.value >= a.goal
          const Icon = done ? a.icon : Lock
          const pct = Math.min(100, Math.round((a.value / a.goal) * 100))
          return (
            <Card
              key={a.id}
              title={`${a.description} (${Math.min(a.value, a.goal)}/${a.goal})`}
              className={cn('relative flex items-center gap-3 overflow-hidden p-3', done ? 'border-accent/40' : 'opacity-80')}
            >
              {done && <div aria-hidden="true" className="pointer-events-none absolute -left-6 -top-6 h-20 w-20 rounded-full bg-accent/15 blur-2xl" />}
              <span
                className={cn(
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full',
                  done ? 'bg-gradient-to-br from-accent to-amber-600 text-accent-foreground shadow-lg shadow-accent/25' : 'bg-surface-2 text-text-subtle',
                )}
              >
                <Icon className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn('truncate text-sm font-semibold', done ? 'text-text' : 'text-text-muted')}>{a.title}</p>
                <p className="truncate text-xs text-text-subtle">{a.description}</p>
                {!done && (
                  <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-accent/70" style={{ width: `${pct}%` }} />
                  </div>
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
