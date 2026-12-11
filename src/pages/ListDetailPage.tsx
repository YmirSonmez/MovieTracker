import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronLeft, ChevronUp, Clock, GripVertical, ListVideo, Loader2, Pencil, Plus, Search, Star, Trash2, X } from 'lucide-react'
import { useListsStore } from '@/store/listsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { useLibraryStore } from '@/store/libraryStore'
import { toast } from '@/store/toastStore'
import { Button, ConfirmDialog, EmptyState, Input, Modal, Textarea } from '@/components/ui'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { formatWatchTime } from '@/utils/stats'
import { DetailLink } from '@/components/media/DetailLink'
import { ShareButton } from '@/components/media/ShareButton'
import { useQuery } from '@/services/queryCache'
import { queries } from '@/services/queries'
import type { MediaSummary } from '@/types/media'

/** Search the catalog and add titles to the list without leaving the page. */
function AddItemsDialog({ open, onOpenChange, listId, itemIds }: { open: boolean; onOpenChange: (o: boolean) => void; listId: string; itemIds: string[] }) {
  const [text, setText] = useState('')
  const [debounced, setDebounced] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setDebounced(text.trim()), 200)
    return () => clearTimeout(t)
  }, [text])
  const enabled = debounced.length >= 2
  const { data, isLoading } = useQuery(enabled ? queries.search(debounced) : null)
  const results: MediaSummary[] = enabled && data ? [...data.movies.slice(0, 8), ...data.shows.slice(0, 6)] : []

  async function toggle(item: MediaSummary) {
    const lists = useListsStore.getState()
    if (itemIds.includes(item.id)) {
      await lists.removeItem(listId, item.id)
    } else {
      await useMediaCacheStore.getState().cache([item])
      await lists.addItem(listId, item.id)
    }
  }

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Listeye içerik ekle">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
          <input
            autoFocus
            data-no-focus-ring
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Film ya da dizi ara..."
            className="h-11 w-full rounded-md border border-border bg-surface-2 pl-9 pr-3 text-sm text-text outline-none placeholder:text-text-subtle focus:border-accent"
          />
        </div>
        <div className="flex max-h-[50vh] min-h-24 flex-col gap-1 overflow-y-auto">
          {!enabled && <p className="py-6 text-center text-sm text-text-subtle">Aramak için en az 2 harf yaz.</p>}
          {enabled && isLoading && results.length === 0 && (
            <div className="flex justify-center py-6 text-text-subtle">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
          {enabled && !isLoading && results.length === 0 && <p className="py-6 text-center text-sm text-text-subtle">Sonuç bulunamadı.</p>}
          {results.map((item) => {
            const added = itemIds.includes(item.id)
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggle(item)}
                className="flex items-center gap-3 rounded-sm p-2 text-left transition-colors hover:bg-surface-2"
              >
                <div className="h-14 w-10 shrink-0 overflow-hidden rounded-sm bg-surface-2">
                  {item.posterPath && <img src={item.posterPath} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-text">{item.title}</p>
                  <p className="text-xs text-text-subtle">
                    {item.mediaType === 'tv' ? 'Dizi' : 'Film'}
                    {item.year ? ` · ${item.year}` : ''}
                  </p>
                </div>
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors',
                    added ? 'border-accent bg-accent text-accent-foreground' : 'border-border text-text-subtle',
                  )}
                >
                  {added ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}

export function ListDetailPage() {
  const { listId = '' } = useParams()
  const navigate = useNavigate()
  const list = useListsStore((s) => s.lists.find((l) => l.id === listId))
  const mediaCache = useMediaCacheStore((s) => s.items)
  const entries = useLibraryStore((s) => s.entries)
  const [editOpen, setEditOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [name, setName] = useState(list?.name ?? '')
  const [description, setDescription] = useState(list?.description ?? '')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [dragIndex, setDragIndex] = useState<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const stats = useMemo(() => {
    const ids = list?.itemIds ?? []
    let watched = 0
    let minutesLeft = 0
    let ratingSum = 0
    let ratingCount = 0
    for (const id of ids) {
      const s = mediaCache[id]
      if (entries[id]?.status === 'completed') watched++
      else if (s?.mediaType === 'movie') minutesLeft += s.runtimeMinutes ?? 0
      if (s?.voteAverage) {
        ratingSum += s.voteAverage
        ratingCount++
      }
    }
    return { watched, minutesLeft, avg: ratingCount ? ratingSum / ratingCount : null }
  }, [list?.itemIds, mediaCache, entries])

  if (!list) {
    return <EmptyState icon={ListVideo} title="Liste bulunamadı" description="Bu liste silinmiş olabilir." />
  }

  const total = list.itemIds.length
  const backdrop = list.itemIds.map((id) => mediaCache[id]?.backdropPath).find(Boolean)

  function reorder(ids: string[]) {
    useListsStore.getState().reorderItems(listId, ids)
  }

  function moveItem(index: number, direction: 'up' | 'down') {
    if (!list) return
    const ids = [...list.itemIds]
    const swapWith = direction === 'up' ? index - 1 : index + 1
    if (swapWith < 0 || swapWith >= ids.length) return
    ;[ids[index], ids[swapWith]] = [ids[swapWith], ids[index]]
    reorder(ids)
  }

  function finishDrag() {
    if (list && dragIndex !== null && overIndex !== null && dragIndex !== overIndex) {
      const ids = [...list.itemIds]
      const [moved] = ids.splice(dragIndex, 1)
      ids.splice(overIndex, 0, moved)
      reorder(ids)
    }
    setDragIndex(null)
    setOverIndex(null)
  }

  function remove(mediaId: string, index: number) {
    useListsStore.getState().removeItem(listId, mediaId)
    toast({
      title: 'Listeden kaldırıldı',
      description: mediaCache[mediaId]?.title,
      action: {
        label: 'Geri al',
        onClick: () => {
          const current = useListsStore.getState().lists.find((l) => l.id === listId)
          if (!current || current.itemIds.includes(mediaId)) return
          const ids = [...current.itemIds]
          ids.splice(Math.min(index, ids.length), 0, mediaId)
          void useListsStore.getState().addItem(listId, mediaId).then(() => reorder(ids))
        },
      },
    })
  }

  return (
    <div className="flex flex-col gap-6 py-6">
      <Link to={ROUTES.lists} className="flex w-fit items-center gap-1 text-sm text-text-subtle hover:text-text">
        <ChevronLeft className="h-4 w-4" /> Listelerim
      </Link>

      <header className="relative overflow-hidden rounded-lg border border-border bg-surface">
        {backdrop && <img src={backdrop} alt="" className="absolute inset-0 h-full w-full object-cover opacity-30" />}
        <div className="absolute inset-0 bg-gradient-to-r from-bg via-bg/85 to-bg/40" />
        <div className="relative flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">Liste</p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-text sm:text-4xl">{list.name}</h1>
              {list.description && <p className="mt-2 max-w-xl text-sm text-text-muted">{list.description}</p>}
            </div>
            <div className="flex items-center gap-1">
              <ShareButton title={list.name} />
              <Button
                variant="ghost"
                size="icon"
                aria-label="Listeyi düzenle"
                onClick={() => {
                  setName(list.name)
                  setDescription(list.description ?? '')
                  setEditOpen(true)
                }}
              >
                <Pencil className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" aria-label="Listeyi sil" onClick={() => setDeleteOpen(true)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-text-muted">
            <span>
              <strong className="text-text">{total}</strong> içerik
            </span>
            {total > 0 && (
              <span className="flex items-center gap-1.5">
                <Check className="h-4 w-4 text-success" />
                <span>
                  <strong className="text-text">{stats.watched}</strong>/{total} izlendi
                </span>
              </span>
            )}
            {stats.minutesLeft > 0 && (
              <span className="flex items-center gap-1.5">
                <Clock className="h-4 w-4" /> ~{formatWatchTime(stats.minutesLeft)} kaldı
              </span>
            )}
            {stats.avg && (
              <span className="flex items-center gap-1.5">
                <Star className="h-4 w-4 text-accent" fill="currentColor" /> ort. {stats.avg.toFixed(1)}
              </span>
            )}
          </div>
          {total > 0 && (
            <div className="h-1.5 max-w-md overflow-hidden rounded-full bg-surface-2">
              <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${(stats.watched / total) * 100}%` }} />
            </div>
          )}
          <Button className="w-fit" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" /> İçerik ekle
          </Button>
        </div>
      </header>

      {total === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Liste boş"
          description="Yukarıdaki 'İçerik ekle' ile arayıp ekleyebilir ya da bir film/dizi detayından 'Listeye ekle'yi kullanabilirsin."
        />
      ) : (
        <ol className="flex flex-col gap-2">
          {list.itemIds.map((mediaId, index) => {
            const summary = mediaCache[mediaId]
            if (!summary) return null
            const watched = entries[mediaId]?.status === 'completed'
            return (
              <li
                key={mediaId}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  setDragIndex(index)
                }}
                onDragEnter={() => setOverIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDragEnd={finishDrag}
                onDrop={(e) => e.preventDefault()}
                className={cn(
                  'group flex cursor-grab items-center gap-3 rounded-md border border-border bg-surface p-2 transition-[opacity,box-shadow,background-color] hover:bg-surface-2/60 active:cursor-grabbing',
                  dragIndex === index && 'opacity-40',
                  overIndex === index && dragIndex !== index && 'ring-2 ring-accent/60',
                )}
              >
                <GripVertical className="hidden h-4 w-4 shrink-0 text-text-subtle sm:block" aria-hidden="true" />
                <span className="w-6 shrink-0 text-center font-mono text-sm font-semibold text-text-subtle">{index + 1}</span>
                <DetailLink
                  mediaId={summary.id}
                  mediaType={summary.mediaType}
                  draggable={false}
                  className="relative h-20 w-14 shrink-0 overflow-hidden rounded-sm bg-surface-2"
                >
                  {summary.posterPath && <img src={summary.posterPath} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />}
                  {watched && (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/45">
                      <Check className="h-5 w-5 text-white" />
                    </span>
                  )}
                </DetailLink>
                <DetailLink mediaId={summary.id} mediaType={summary.mediaType} draggable={false} className="min-w-0 flex-1">
                  <p className="truncate font-medium text-text hover:text-accent">{summary.title}</p>
                  <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-text-subtle">
                    <span>{summary.mediaType === 'tv' ? 'Dizi' : 'Film'}</span>
                    {summary.year && <span>· {summary.year}</span>}
                    {summary.voteAverage ? (
                      <span className="flex items-center gap-0.5">
                        · <Star className="h-3 w-3 text-accent" fill="currentColor" /> {summary.voteAverage.toFixed(1)}
                      </span>
                    ) : null}
                    {watched && <span className="text-success">· İzlendi</span>}
                  </p>
                </DetailLink>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button size="icon-sm" variant="ghost" aria-label="Yukarı taşı" disabled={index === 0} onClick={() => moveItem(index, 'up')} className="sm:hidden">
                    <ChevronUp className="h-4 w-4" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label="Aşağı taşı"
                    disabled={index === total - 1}
                    onClick={() => moveItem(index, 'down')}
                    className="sm:hidden"
                  >
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label="Listeden kaldır" onClick={() => remove(mediaId, index)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <AddItemsDialog open={addOpen} onOpenChange={setAddOpen} listId={list.id} itemIds={list.itemIds} />

      <Modal open={editOpen} onOpenChange={setEditOpen} title="Listeyi düzenle">
        <div className="flex flex-col gap-3">
          <Input label="Liste adı" value={name} onChange={(e) => setName(e.target.value)} />
          <Textarea label="Açıklama" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          <Button
            className="self-end"
            disabled={!name.trim()}
            onClick={async () => {
              await useListsStore.getState().renameList(list.id, name.trim())
              await useListsStore.getState().setDescription(list.id, description.trim())
              setEditOpen(false)
            }}
          >
            Kaydet
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Liste silinsin mi?"
        description="Bu liste kalıcı olarak silinecek."
        onConfirm={() => {
          useListsStore.getState().deleteList(list.id)
          navigate(ROUTES.lists)
        }}
      />
    </div>
  )
}
