import { useMemo } from 'react'
import { Flame, Trophy } from 'lucide-react'
import { cn } from '@/utils/cn'
import { computeStreaks } from '@/utils/streaks'

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const MONTHS = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara']
const LEVELS = ['bg-surface-2', 'bg-accent/25', 'bg-accent/45', 'bg-accent/70', 'bg-accent']
const tipFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })

interface Props {
  year: number
  /** "YYYY-MM-DD" -> number of things watched that day (all years). */
  counts: Map<string, number>
}

/** A year of viewing as a GitHub-style grid: one square per day, weeks as
 * columns starting Monday, deeper accent for busier days. */
export function ActivityHeatmap({ year, counts }: Props) {
  const { weeks, monthStarts, total, activeDays } = useMemo(() => {
    const start = new Date(year, 0, 1)
    const offset = (start.getDay() + 6) % 7 // Monday = 0
    const cells: Array<{ key: string; date: Date; count: number } | null> = Array.from({ length: offset }, () => null)
    const today = new Date()
    for (let d = new Date(start); d.getFullYear() === year; d.setDate(d.getDate() + 1)) {
      const key = dayKey(d)
      cells.push(d > today ? null : { key, date: new Date(d), count: counts.get(key) ?? 0 })
    }
    const weeks: (typeof cells)[] = []
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
    // A month's label sits over the week that contains its 1st.
    const monthStarts = new Map<number, string>()
    weeks.forEach((week, i) => {
      const first = week.find((c) => c?.date.getDate() === 1)
      if (first) monthStarts.set(i, MONTHS[first.date.getMonth()])
    })
    let total = 0
    let activeDays = 0
    for (const c of cells) if (c && c.count > 0) {
      total += c.count
      activeDays += 1
    }
    return { weeks, monthStarts, total, activeDays }
  }, [year, counts])

  const streaks = useMemo(() => computeStreaks(new Set([...counts.entries()].filter(([, n]) => n > 0).map(([k]) => k))), [counts])
  const level = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
        <span className="text-text-muted">
          <span className="font-mono font-semibold text-text">{total}</span> izleme · <span className="font-mono font-semibold text-text">{activeDays}</span> aktif gün
        </span>
        <span className="flex items-center gap-1.5 text-text-muted">
          <Flame className={cn('h-4 w-4', streaks.current > 0 ? 'text-accent' : 'text-text-subtle')} />
          Güncel seri <span className="font-mono font-semibold text-text">{streaks.current}</span> gün
        </span>
        <span className="flex items-center gap-1.5 text-text-muted">
          <Trophy className="h-4 w-4 text-text-subtle" />
          En uzun <span className="font-mono font-semibold text-text">{streaks.longest}</span> gün
        </span>
      </div>
      <div className="rail-scroll overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1">
          <div className="flex gap-[3px] pl-7 text-[10px] text-text-subtle">
            {weeks.map((_, i) => (
              <span key={i} className="w-[11px] shrink-0 overflow-visible whitespace-nowrap">
                {monthStarts.get(i) ?? ''}
              </span>
            ))}
          </div>
          <div className="flex gap-[3px]">
            <div className="flex w-6 shrink-0 flex-col gap-[3px] text-[9px] leading-[11px] text-text-subtle">
              {['Pzt', '', 'Çar', '', 'Cum', '', ''].map((d, i) => (
                <span key={i} className="h-[11px]">
                  {d}
                </span>
              ))}
            </div>
            {weeks.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-[3px]">
                {Array.from({ length: 7 }).map((_, di) => {
                  const cell = week[di]
                  if (!cell) return <span key={di} className="h-[11px] w-[11px]" />
                  return (
                    <span
                      key={di}
                      title={`${tipFmt.format(cell.date)}: ${cell.count === 0 ? 'izleme yok' : `${cell.count} izleme`}`}
                      className={cn('h-[11px] w-[11px] rounded-[3px]', LEVELS[level(cell.count)])}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 self-end text-[10px] text-text-subtle">
        Az
        {LEVELS.map((c) => (
          <span key={c} className={cn('h-[11px] w-[11px] rounded-[3px]', c)} />
        ))}
        Çok
      </div>
    </div>
  )
}
