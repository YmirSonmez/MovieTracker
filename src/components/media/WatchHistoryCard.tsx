import { useState } from 'react'
import { CalendarPlus, History, Trash2 } from 'lucide-react'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { Button, Card } from '@/components/ui'
import type { MediaSummary } from '@/types/media'

const dateFmt = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })

/** Local YYYY-MM-DD for a date input. */
function toInputValue(iso: string): string {
  const d = new Date(iso)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** A date input's day, at noon local time (so time zones never shift it a day). */
function fromInputValue(value: string): string {
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d, 12).toISOString()
}

/**
 * Every time the user watched this movie: change a viewing's date, remove
 * one, or log a viewing on a past date - so statistics reflect when things
 * were actually watched, not when they were entered.
 */
export function WatchHistoryCard({ summary }: { summary: MediaSummary }) {
  const records = useLibraryStore((s) => s.watchRecords)
  const mine = records.filter((r) => r.mediaId === summary.id).sort((a, b) => b.watchedAt.localeCompare(a.watchedAt))
  const [adding, setAdding] = useState(false)
  const [newDate, setNewDate] = useState(() => toInputValue(new Date().toISOString()))
  const today = toInputValue(new Date().toISOString())

  function addViewing() {
    const store = useLibraryStore.getState()
    void useMediaCacheStore.getState().cache([summary])
    if (mine.length === 0) void store.markWatched(summary.id, summary.mediaType, fromInputValue(newDate), summary.runtimeMinutes)
    else void store.rewatch(summary.id, summary.mediaType, fromInputValue(newDate), summary.runtimeMinutes)
    setAdding(false)
  }

  return (
    <Card className="flex flex-col gap-3 p-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-text">
          <History className="h-4 w-4 text-accent" /> İzleme geçmişi
          {mine.length > 1 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-bold text-accent">{mine.length} kez</span>}
        </h2>
        {!adding && (
          <Button variant="ghost" size="sm" onClick={() => setAdding(true)}>
            <CalendarPlus className="h-3.5 w-3.5" /> {mine.length === 0 ? 'Geçmiş bir tarihte izledim' : 'İzleme ekle'}
          </Button>
        )}
      </div>

      {adding && (
        <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface-2/60 p-2">
          <input
            type="date"
            value={newDate}
            max={today}
            onChange={(e) => setNewDate(e.target.value)}
            aria-label="İzleme tarihi"
            className="h-9 rounded-full border border-border bg-surface px-3 text-sm text-text"
          />
          <Button size="sm" onClick={addViewing} disabled={!newDate}>
            Kaydet
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>
            Vazgeç
          </Button>
        </div>
      )}

      {mine.length > 0 ? (
        <ul className="flex flex-col divide-y divide-border">
          {mine.map((record) => (
            <li key={record.id} className="flex items-center gap-3 py-2">
              <span className="h-2 w-2 shrink-0 rounded-full bg-accent" aria-hidden="true" />
              <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-text">
                <span className="sr-only">İzleme tarihi</span>
                <span className="truncate">{dateFmt.format(new Date(record.watchedAt))}</span>
                {record.isRewatch && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-text-muted">tekrar</span>}
                <input
                  type="date"
                  value={toInputValue(record.watchedAt)}
                  max={today}
                  onChange={(e) => e.target.value && void useLibraryStore.getState().setWatchDate(record.id, fromInputValue(e.target.value))}
                  className="ml-auto h-8 w-9 cursor-pointer rounded-full border border-transparent bg-transparent text-transparent hover:border-border [&::-webkit-calendar-picker-indicator]:m-0 [&::-webkit-calendar-picker-indicator]:cursor-pointer [&::-webkit-calendar-picker-indicator]:opacity-60"
                  title="Tarihi değiştir"
                />
              </label>
              <button
                type="button"
                aria-label="Bu izlemeyi sil"
                title="Bu izlemeyi sil"
                onClick={() => void useLibraryStore.getState().deleteWatchRecord(record.id)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-text-subtle transition-colors hover:bg-danger/10 hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        !adding && <p className="text-xs text-text-subtle">Bu filmi daha önce izlediysen, izlediğin tarihi ekleyebilirsin.</p>
      )}
    </Card>
  )
}
