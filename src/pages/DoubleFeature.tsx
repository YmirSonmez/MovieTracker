import { useState } from 'react'
import { CalendarPlus, Shuffle, Ticket } from 'lucide-react'
import { Button } from '@/components/ui'
import { DetailLink } from '@/components/media/DetailLink'
import type { MediaSummary } from '@/types/media'
import { calendar, schedule } from '@/utils/showtime'

const clock = (date: Date) => date.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })
const day = (date: Date) => date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })

export function DoubleFeature({ movies }: { movies: MediaSummary[] }) {
  const [index, setIndex] = useState(0)
  const [time, setTime] = useState('20:00')
  const available = movies.filter((m): m is MediaSummary & { runtimeMinutes: number } =>
    m?.mediaType === 'movie' && (m.runtimeMinutes ?? 0) > 0)
  if (available.length < 2) return null

  const first = available[index % available.length]
  const second = available[(index + 1) % available.length]
  const { start, next, end } = schedule(time || '20:00', first.runtimeMinutes, second.runtimeMinutes)
  const title = 'Çifte Seans • ' + first.title + ' + ' + second.title

  return (
    <details className="rounded-2xl border border-accent/30 bg-linear-to-br from-accent/10 to-surface">
      <summary className="cursor-pointer p-4 font-bold text-accent">
        <Ticket className="mx-2 inline size-5" />Çifte Seans
        <span className="ml-3 inline-block text-xs font-medium text-text-muted">2 film · 15 dk ara</span>
      </summary>
      <div className="space-y-4 px-4 pb-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label>Başlangıç
            <input type="time" required value={time} onChange={e => setTime(e.target.value)}
              className="ml-2 rounded-lg bg-surface-2 px-3 py-2 font-mono text-text" />
          </label>
          {time && <span className="text-text-muted">{day(start)} · Bitiş {day(start) !== day(end) && day(end)} {clock(end)}</span>}
        </div>
        <div aria-live="polite" className="grid gap-3 sm:grid-cols-2">
          {[first, second].map((film, i) => (
            <DetailLink key={film.id} mediaId={film.id} mediaType="movie"
              className="flex items-center gap-4 rounded-xl bg-surface-2 p-2 hover:ring-1 hover:ring-accent">
              {film.posterPath && <img src={film.posterPath} alt="" className="h-24 w-16 rounded-lg object-cover" />}
              <div>
                <div className="font-mono text-xs tracking-widest text-accent">0{i + 1} / {time && clock(i ? next : start)}</div>
                <div className="my-1 font-bold">{film.title}</div>
                <div className="text-xs text-text-muted">{film.runtimeMinutes} dk</div>
              </div>
            </DetailLink>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 border-t border-dashed border-accent/30 pt-4">
          {time && <Button asChild size="sm">
            <a download="cifte-seans.ics" href={'data:text/calendar;charset=utf-8,' + encodeURIComponent(calendar(start, end, title))}>
              <CalendarPlus size={16} /> Takvime ekle
            </a>
          </Button>}
          <Button size="sm" variant="secondary" onClick={() => setIndex(index + 1)}>
            <Shuffle size={16} /> {available.length === 2 ? 'Sırayı değiştir' : 'Sonraki ikili'}
          </Button>
        </div>
      </div>
    </details>
  )
}
