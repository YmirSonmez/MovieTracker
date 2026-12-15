import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@/utils/routes'
import { usePlatforms } from '@/components/discover/Platforms'
import { useAvailability } from '@/hooks/useAvailability'
import { DoubleFeature } from './DoubleFeature'
import { useMemo, useState } from 'react'
import { Bookmark, Check, ChevronDown, ChevronUp, Clock, Dices, GripVertical, Pencil, Sparkles, Star, X } from 'lucide-react'
import { genreName } from '@/data/genres'
import { formatWatchTime } from '@/utils/stats'
import { cn } from '@/utils/cn'
import { openPicker } from '@/store/pickerStore'
import { useLibraryStore } from '@/store/libraryStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useLibraryActions } from '@/hooks/useLibraryActions'
import { useTasteProfile } from '@/hooks/useRecommendations'
import { quickMatch } from '@/utils/match'
import { Button, Card, EmptyState, Select, Textarea } from '@/components/ui'
import { DetailLink } from '@/components/media/DetailLink'
import type { LibraryEntry, WatchlistPriority } from '@/types/watch'
import type { MediaSummary } from '@/types/media'

type TypeFilter = 'all' | 'movie' | 'tv'

const PRIORITY_LABEL: Record<WatchlistPriority, string> = { high: 'Yüksek', medium: 'Orta', low: 'Düşük' }
const PRIORITY_WEIGHT: Record<WatchlistPriority, number> = { high: 0, medium: 1, low: 2 }
const PRIORITY_BAR: Record<WatchlistPriority, string> = { high: 'bg-danger', medium: 'bg-accent/60', low: 'bg-text-subtle/40' }

function WatchlistRow({
  entry,
  summary,
  onMove,
  isFirst,
  isLast,
  drag,
  platforms,
  match,
}: {
  entry: LibraryEntry
  summary: MediaSummary
  onMove: (direction: 'up' | 'down') => void
  isFirst: boolean
  isLast: boolean
  /** Drag-to-reorder wiring; absent while the list is filtered or sorted. */
  drag?: { onDragStart: () => void; onDragEnter: () => void; onDragEnd: () => void; isDragging: boolean; isOver: boolean }
  /** Personal "% match", when there's enough history. */
  platforms?: string
  match?: number | null
}) {
  const { markWatched, removeFromWatchlist } = useLibraryActions()
  const [editingNote, setEditingNote] = useState(false)
  const [note, setNote] = useState(entry.watchlistNote ?? '')

  return (
    <Card
      draggable={Boolean(drag)}
      onDragStart={(e) => {
        if (!drag) return
        e.dataTransfer.effectAllowed = 'move'
        drag.onDragStart()
      }}
      onDragEnter={drag?.onDragEnter}
      onDragOver={(e) => drag && e.preventDefault()}
      onDragEnd={drag?.onDragEnd}
      onDrop={(e) => e.preventDefault()}
      className={cn(
        'relative flex gap-3 p-3 transition-[opacity,box-shadow] sm:items-start',
        drag && 'cursor-grab active:cursor-grabbing',
        drag?.isDragging && 'opacity-40',
        drag?.isOver && !drag.isDragging && 'ring-2 ring-accent/60',
      )}
    >
      <span aria-hidden="true" className={cn('absolute inset-y-3 left-0 w-1 rounded-r-full', PRIORITY_BAR[entry.watchlistPriority ?? 'medium'])} />
      {drag && <GripVertical className="hidden h-5 w-5 shrink-0 self-center text-text-subtle sm:block" aria-hidden="true" />}
      <DetailLink mediaId={summary.id} mediaType={summary.mediaType} draggable={false} className="h-28 w-[75px] shrink-0 overflow-hidden rounded-sm bg-surface-2 shadow-md shadow-black/30 sm:h-32 sm:w-[85px]">
        {summary.posterPath && <img src={summary.posterPath} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />}
      </DetailLink>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <DetailLink mediaId={summary.id} mediaType={summary.mediaType} draggable={false} className="font-semibold text-text hover:text-accent">
              {summary.title}
            </DetailLink>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-text-subtle">
              <span>{summary.mediaType === 'tv' ? 'Dizi' : 'Film'}</span>
              {summary.year && <span>· {summary.year}</span>}
              {summary.mediaType === 'movie' && summary.runtimeMinutes ? <span>· {summary.runtimeMinutes} dk</span> : null}
              {summary.voteAverage != null && summary.voteAverage > 0 && (
                <span className="flex items-center gap-0.5">
                  · <Star className="h-3 w-3 text-accent" fill="currentColor" />
                  <span className="font-mono">{summary.voteAverage.toFixed(1)}</span>
                </span>
              )}
              {match != null && (
                <span className={cn('font-mono', match >= 80 ? 'text-success' : match >= 60 ? 'text-accent' : 'text-text-subtle')}>
                  · %{match} uyum
                </span>
              )}
            </p>
            {platforms && <p className="mt-1 text-sm font-semibold text-accent">{platforms}</p>}
            {summary.genreIds.length > 0 && (
              <p className="mt-0.5 truncate text-xs text-text-muted">{summary.genreIds.slice(0, 3).map(genreName).join(' · ')}</p>
            )}
          </div>
          <Select
            size="sm"
            value={entry.watchlistPriority ?? 'medium'}
            onValueChange={(v) => useLibraryStore.getState().addToWatchlist(entry.mediaId, entry.mediaType, v as WatchlistPriority, entry.watchlistNote)}
            options={(['high', 'medium', 'low'] as WatchlistPriority[]).map((p) => ({ value: p, label: PRIORITY_LABEL[p] }))}
          />
        </div>

        {editingNote ? (
          <div className="flex flex-col gap-2">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Kısa bir not (opsiyonel)" aria-label="Not" />
            <div className="flex gap-2">
              <Button
                size="sm"
                onClick={async () => {
                  await useLibraryStore.getState().addToWatchlist(entry.mediaId, entry.mediaType, entry.watchlistPriority, note.trim())
                  setEditingNote(false)
                }}
              >
                Kaydet
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditingNote(false)}>
                Vazgeç
              </Button>
            </div>
          </div>
        ) : entry.watchlistNote ? (
          <button type="button" onClick={() => setEditingNote(true)} className="flex items-start gap-1.5 text-left text-sm text-text-muted hover:text-text">
            <Pencil className="mt-0.5 h-3 w-3 shrink-0" /> {entry.watchlistNote}
          </button>
        ) : (
          <button type="button" onClick={() => setEditingNote(true)} className="w-fit text-sm text-accent hover:underline">
            + Not ekle
          </button>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
          <Button size="sm" onClick={() => markWatched(summary)}>
            <Check className="h-3.5 w-3.5" /> İzledim
          </Button>
          <Button size="sm" variant="ghost" onClick={() => removeFromWatchlist(summary)}>
            <X className="h-3.5 w-3.5" /> Kaldır
          </Button>
          <div className="ml-auto flex items-center gap-1">
            <Button size="icon-sm" variant="ghost" aria-label="Yukarı taşı" disabled={isFirst} onClick={() => onMove('up')}>
              <ChevronUp className="h-4 w-4" />
            </Button>
            <Button size="icon-sm" variant="ghost" aria-label="Aşağı taşı" disabled={isLast} onClick={() => onMove('down')}>
              <ChevronDown className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </Card>
  )
}

export function WatchlistPage() {
  const entries = useLibraryStore((s) => s.entries)
  const mediaCache = useMediaCacheStore((s) => s.items)
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all')
  const [sortMode, setSortMode] = useState<'manual' | 'priority' | 'forYou'>('manual')
  const sortByPriority = sortMode === 'priority'
  const profile = useTasteProfile()
  const matches = useMemo(() => {
    const out = new Map<string, number | null>()
    for (const e of Object.values(entries)) {
      if (e.status !== 'planned') continue
      const summary = mediaCache[e.mediaId]
      out.set(e.mediaId, summary ? quickMatch(summary, profile) : null)
    }
    return out
  }, [entries, mediaCache, profile])
  const hasMatches = [...matches.values()].some((m) => m !== null)

  const candidates = useMemo(
    () =>
      Object.values(entries)
        .filter((e) => e.status === 'planned')
        .filter((e) => typeFilter === 'all' || e.mediaType === typeFilter)
        .sort((a, b) => {
          if (sortMode === 'forYou') {
            const diff = (matches.get(b.mediaId) ?? 0) - (matches.get(a.mediaId) ?? 0)
            if (diff !== 0) return diff
          }
          if (sortByPriority) {
            const diff = PRIORITY_WEIGHT[a.watchlistPriority ?? 'medium'] - PRIORITY_WEIGHT[b.watchlistPriority ?? 'medium']
            if (diff !== 0) return diff
          }
          return (a.watchlistOrder ?? 0) - (b.watchlistOrder ?? 0)
        }),
    [entries, typeFilter, sortByPriority, sortMode, matches],
  )

  const navigate = useNavigate()
  const { controls, ids } = usePlatforms()
  const { results, remaining, failed, retry } = useAvailability(candidates.map(e => e.mediaId), Boolean(ids))
  const providers = (id: string) => results[id]?.filter(p => ids?.includes(p.id)).map(p => p.name).join(' · ')
  const watchlistEntries = ids ? candidates.filter(e => providers(e.mediaId)) : candidates

  const allWatchlist = Object.values(entries).filter((e) => e.status === 'planned')
  const movieCount = allWatchlist.filter((e) => e.mediaType === 'movie').length
  const showCount = allWatchlist.filter((e) => e.mediaType === 'tv').length

  function moveItem(mediaId: string, direction: 'up' | 'down') {
    const orderedIds = watchlistEntries.map((e) => e.mediaId)
    const index = orderedIds.indexOf(mediaId)
    const swapWith = direction === 'up' ? index - 1 : index + 1
    if (swapWith < 0 || swapWith >= orderedIds.length) return
    ;[orderedIds[index], orderedIds[swapWith]] = [orderedIds[swapWith], orderedIds[index]]
    useLibraryStore.getState().reorderWatchlist(orderedIds)
  }

  const canDrag = !ids && typeFilter === 'all' && sortMode === 'manual' && watchlistEntries.length > 1
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  function finishDrag() {
    if (dragId && overId && dragId !== overId) {
      const ids = watchlistEntries.map((e) => e.mediaId).filter((id) => id !== dragId)
      ids.splice(ids.indexOf(overId) + (watchlistEntries.findIndex((e) => e.mediaId === dragId) < watchlistEntries.findIndex((e) => e.mediaId === overId) ? 1 : 0), 0, dragId)
      useLibraryStore.getState().reorderWatchlist(ids)
    }
    setDragId(null)
    setOverId(null)
  }

  const movieMinutes = allWatchlist.reduce((n, e) => n + (e.mediaType === 'movie' ? (mediaCache[e.mediaId]?.runtimeMinutes ?? 0) : 0), 0)

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">İzleme Listesi</h1>
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-text-subtle">
            {movieCount} film ve {showCount} dizi bekliyor
            {movieMinutes > 0 && (
              <span className="flex items-center gap-1">
                · <Clock className="h-3.5 w-3.5" /> filmler ~{formatWatchTime(movieMinutes)}
              </span>
            )}
          </p>
        </div>
        {ids ? (
          <Button disabled={!watchlistEntries.length} onClick={() => {
            const pick = watchlistEntries[Math.floor(Math.random() * watchlistEntries.length)]
            navigate(pick.mediaType === 'movie' ? ROUTES.movieDetail(pick.mediaId) : ROUTES.showDetail(pick.mediaId))
          }}>
            <Dices className="size-4" /> Eşleşmelerden seç
          </Button>
        ) : movieCount + showCount > 1 && (
          <Button onClick={openPicker}>
            <Dices className="h-4 w-4" /> Ne izlesem?
          </Button>
        )}
      </div>

      {controls}
      {ids && (
        <div role="status" className="flex flex-wrap items-center gap-2 text-sm text-text-muted">
          <strong className="text-accent">{watchlistEntries.length} eşleşme</strong>
          {remaining > 0 && <span>Kontrol ediliyor · {candidates.length - remaining}/{candidates.length}</span>}
          {failed > 0 && <span>{failed} yapım kontrol edilemedi.</span>}
          {failed > 0 && !remaining && <Button size="sm" variant="outline" onClick={retry}>Tekrar dene</Button>}
        </div>
      )}
      <DoubleFeature movies={watchlistEntries.map(e => mediaCache[e.mediaId])} />

      <div className="flex flex-wrap items-center gap-2">
        {(['all', 'movie', 'tv'] as TypeFilter[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              typeFilter === t ? 'bg-accent text-accent-foreground' : 'bg-surface-2 text-text-muted hover:text-text'
            }`}
          >
            {t === 'all' ? 'Tümü' : t === 'movie' ? 'Filmler' : 'Diziler'}
          </button>
        ))}
        <div className="ml-auto flex gap-2">
          {hasMatches && (
            <button
              type="button"
              aria-pressed={sortMode === 'forYou'}
              onClick={() => setSortMode((m) => (m === 'forYou' ? 'manual' : 'forYou'))}
              className={`flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                sortMode === 'forYou' ? 'bg-accent text-accent-foreground' : 'bg-surface-2 text-text-muted hover:text-text'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" /> Bana göre
            </button>
          )}
          <button
            type="button"
            aria-pressed={sortByPriority}
            onClick={() => setSortMode((m) => (m === 'priority' ? 'manual' : 'priority'))}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              sortByPriority ? 'bg-accent text-accent-foreground' : 'bg-surface-2 text-text-muted hover:text-text'
            }`}
          >
            Önceliğe göre
          </button>
        </div>
      </div>

      {ids && !watchlistEntries.length ? (
        remaining ? null : <EmptyState icon={Bookmark} title="Eşleşme bulunamadı"
          description="Diğer yapımları görmek için Platformlarım filtresini kapatabilirsin." />
      ) : watchlistEntries.length === 0 ? (
        <EmptyState icon={Bookmark} title="Bekleyen bir şey yok" description="İzleme listen boş. Keşfet'ten bir şeyler ekle." />
      ) : (
        <div className="flex flex-col gap-3">
          {watchlistEntries.map((entry, i) => {
            const summary = mediaCache[entry.mediaId]
            if (!summary) return null
            return (
              <WatchlistRow
                key={entry.id}
                entry={entry}
                summary={summary}
                platforms={ids ? providers(entry.mediaId) : undefined}
                isFirst={!canDrag || i === 0}
                isLast={!canDrag || i === watchlistEntries.length - 1}
                onMove={(dir) => moveItem(entry.mediaId, dir)}
                match={matches.get(entry.mediaId)}
                drag={
                  canDrag
                    ? {
                        onDragStart: () => setDragId(entry.mediaId),
                        onDragEnter: () => setOverId(entry.mediaId),
                        onDragEnd: finishDrag,
                        isDragging: dragId === entry.mediaId,
                        isOver: overId === entry.mediaId,
                      }
                    : undefined
                }
              />
            )
          })}
        </div>
      )}
    </div>
  )
}
