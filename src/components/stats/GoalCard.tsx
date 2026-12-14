import { useMemo, useState } from 'react'
import { Check, Pencil, Plus, Target, Trophy, X } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useProfileStore } from '@/store/profileStore'
import { Card } from '@/components/ui'
import { cn } from '@/utils/cn'

const PRESETS = [12, 24, 52, 100]

function Ring({ percent }: { percent: number }) {
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <svg viewBox="0 0 80 80" className="h-20 w-20 shrink-0 -rotate-90" aria-hidden="true">
      <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-surface-2" />
      <circle
        cx="40"
        cy="40"
        r={r}
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - Math.min(1, percent))}
        className="stroke-accent transition-[stroke-dashoffset] duration-700 ease-out"
      />
    </svg>
  )
}

/** A movies-per-year goal: a ring, the count so far and whether you're
 * ahead of or behind the pace the goal needs. */
export function GoalCard({ className }: { className?: string }) {
  const { year, goal, count, save: saveGoal } = useMovieGoal()
  const [editing, setEditing] = useState(false)
  const [custom, setCustom] = useState('')

  function save(value: number) {
    if (!saveGoal(value)) return
    setEditing(false)
    setCustom('')
  }

  if (!goal || editing) {
    return (
      <Card className={cn('flex flex-col gap-3 p-4', className)}>
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-accent" />
          <p className="text-sm font-semibold text-text">{year} film hedefin</p>
        </div>
        <p className="text-xs text-text-subtle">Bu yıl kaç film izlemek istiyorsun? Şimdiye kadar {count} film izledin.</p>
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => save(n)}
              className={cn(
                'rounded-full border px-3 py-1 text-sm font-medium transition-colors',
                goal === n ? 'border-accent bg-accent text-accent-foreground' : 'border-border bg-surface-2 text-text-muted hover:text-text',
              )}
            >
              {n}
            </button>
          ))}
          <form
            className="flex items-center gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              save(Number(custom))
            }}
          >
            <input
              type="number"
              min={1}
              max={1000}
              inputMode="numeric"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              placeholder="Özel"
              aria-label="Özel hedef"
              className="h-8 w-20 rounded-full border border-border bg-surface-2 px-3 text-sm text-text outline-none focus:border-accent"
            />
          </form>
        </div>
      </Card>
    )
  }

  const start = new Date(year, 0, 1).getTime()
  const end = new Date(year + 1, 0, 1).getTime()
  const expected = goal * ((Date.now() - start) / (end - start))
  const diff = Math.round(count - expected)
  const done = count >= goal

  return (
    <Card className={cn('relative flex items-center gap-4 p-4', className)}>
      <div className="relative">
        <Ring percent={count / goal} />
        <span className="absolute inset-0 flex items-center justify-center">
          {done ? <Trophy className="h-6 w-6 text-accent" /> : <span className="font-mono text-sm font-bold text-text">%{Math.round((count / goal) * 100)}</span>}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-text-subtle">{year} hedefi</p>
        <p className="text-xl font-extrabold tracking-tight text-text">
          {count} <span className="text-base font-semibold text-text-subtle">/ {goal} film</span>
        </p>
        <p className={cn('mt-0.5 text-xs font-medium', done ? 'text-accent' : diff >= 0 ? 'text-success' : 'text-text-muted')}>
          {done ? 'Hedefe ulaştın! 🎉' : diff > 0 ? `Planın ${diff} film önündesin` : diff === 0 ? 'Tam planında gidiyorsun' : `Plana yetişmek için ${-diff} film daha`}
        </p>
      </div>
      <button
        type="button"
        aria-label="Hedefi düzenle"
        onClick={() => setEditing(true)}
        className="absolute right-2 top-2 rounded-full p-1.5 text-text-subtle hover:bg-surface-2 hover:text-text"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
    </Card>
  )
}

function useMovieGoal() {
  const year = new Date().getFullYear()
  const key = String(year)
  const goal = useProfileStore((s) => s.profile.yearlyGoals?.[key])
  const watchRecords = useLibraryStore((s) => s.watchRecords)
  const count = useMemo(() => {
    const ids = new Set<string>()
    for (const r of watchRecords) if (r.mediaType === 'movie' && new Date(r.watchedAt).getFullYear() === year) ids.add(r.mediaId)
    return ids.size
  }, [watchRecords, year])
  function save(value: number) {
    if (!Number.isFinite(value) || value < 1) return false
    const profile = useProfileStore.getState()
    void profile.updateProfile({ yearlyGoals: { ...profile.profile.yearlyGoals, [key]: Math.round(Math.min(value, 1000)) } })
    return true
  }
  return { year, goal, count, save }
}

/** The yearly goal as a hairline: a thin bar and a few faint words. Meant to
 * sit quietly under the home greeting - the full card lives in Stats. */
export function GoalLine({ className }: { className?: string }) {
  const { year, goal, count, save } = useMovieGoal()
  const [editing, setEditing] = useState(false)
  const [custom, setCustom] = useState('')

  if (editing) {
    const pick = (n: number) => {
      if (save(n)) {
        setEditing(false)
        setCustom('')
      }
    }
    return (
      <div className={cn('flex flex-wrap items-center gap-1.5 text-[11px] text-text-subtle', className)}>
        <span className="mr-0.5">{year} hedefi:</span>
        {PRESETS.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => pick(n)}
            className={cn(
              'rounded-full px-2 py-0.5 font-mono transition-colors',
              goal === n ? 'bg-accent/15 text-accent' : 'bg-surface-2/70 text-text-muted hover:text-text',
            )}
          >
            {n}
          </button>
        ))}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            pick(Number(custom))
          }}
        >
          <input
            type="number"
            min={1}
            max={1000}
            inputMode="numeric"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            placeholder="özel"
            aria-label="Özel hedef"
            className="h-5 w-14 rounded-full bg-surface-2/70 px-2 font-mono text-[11px] text-text outline-none [appearance:textfield] focus-visible:ring-1 focus-visible:ring-accent/50 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
        </form>
        <button type="button" aria-label="Vazgeç" onClick={() => setEditing(false)} className="rounded-full p-0.5 hover:text-text">
          <X className="h-3 w-3" />
        </button>
      </div>
    )
  }

  if (!goal) {
    return (
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={cn('flex w-fit items-center gap-1 text-[11px] text-text-subtle/70 transition-colors hover:text-text-muted', className)}
      >
        <Plus className="h-3 w-3" /> {year} için film hedefi koy
      </button>
    )
  }

  const start = new Date(year, 0, 1).getTime()
  const end = new Date(year + 1, 0, 1).getTime()
  const diff = Math.round(count - goal * ((Date.now() - start) / (end - start)))
  const done = count >= goal
  const note = done ? null : diff > 0 ? `planın ${diff} önünde` : diff === 0 ? 'tam planında' : `${-diff} geride`

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      title="Hedefi düzenle"
      className={cn('group flex w-fit items-center gap-2 text-[11px] text-text-subtle/80 transition-colors hover:text-text-muted', className)}
    >
      <span className="relative h-[3px] w-20 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
        <span
          className={cn('absolute inset-y-0 left-0 rounded-full transition-[width] duration-700', done ? 'bg-accent/70' : 'bg-accent/50')}
          style={{ width: `${Math.min(100, (count / goal) * 100)}%` }}
        />
      </span>
      <span>
        {year} hedefi <span className="font-mono">{count}/{goal}</span>
        {done ? <Check className="ml-1 inline h-3 w-3 align-[-2px] text-accent/80" /> : <span className="opacity-70"> · {note}</span>}
      </span>
      <Pencil className="h-2.5 w-2.5 opacity-0 transition-opacity group-hover:opacity-60" />
    </button>
  )
}
