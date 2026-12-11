import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ListVideo, Plus, Trash2 } from 'lucide-react'
import { useListsStore } from '@/store/listsStore'
import { useMediaCacheStore } from '@/store/mediaCacheStore'
import { Button, Card, ConfirmDialog, EmptyState, Input, Modal, Textarea } from '@/components/ui'
import { ROUTES } from '@/utils/routes'
import { useLibraryStore } from '@/store/libraryStore'
import { ListCover } from '@/components/lists/ListCover'

export function ListsPage() {
  const lists = useListsStore((s) => s.lists)
  const mediaCache = useMediaCacheStore((s) => s.items)
  const entries = useLibraryStore((s) => s.entries)
  const [createOpen, setCreateOpen] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null)

  async function handleCreate() {
    if (!name.trim()) return
    await useListsStore.getState().createList(name.trim(), description.trim() || undefined)
    setName('')
    setDescription('')
    setCreateOpen(false)
  }

  return (
    <div className="flex flex-col gap-6 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-text sm:text-3xl">Listelerim</h1>
          {lists.length > 0 && (
            <p className="text-sm text-text-subtle">
              {lists.length} liste · {lists.reduce((n, l) => n + l.itemIds.length, 0)} içerik
            </p>
          )}
        </div>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> Yeni Liste
        </Button>
      </div>

      {lists.length === 0 ? (
        <EmptyState
          icon={ListVideo}
          title="Henüz listen yok"
          description='"En İyi 10 Filmim" ya da "Christopher Nolan Filmleri" gibi kendi listelerini oluştur.'
          action={<Button onClick={() => setCreateOpen(true)}>Yeni Liste Oluştur</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...lists].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).map((list) => {
            const items = list.itemIds.map((id) => mediaCache[id])
            const watched = list.itemIds.filter((id) => entries[id]?.status === 'completed').length
            const pct = list.itemIds.length ? Math.round((watched / list.itemIds.length) * 100) : 0
            return (
              <Card key={list.id} interactive className="group relative flex flex-col gap-3 overflow-hidden p-0">
                <Link to={ROUTES.listDetail(list.id)} className="flex flex-col">
                  <ListCover items={items} className="rounded-none" />
                  <div className="flex flex-col gap-1.5 p-4 pt-3">
                    <p className="truncate font-semibold text-text group-hover:text-accent">{list.name}</p>
                    {list.description && <p className="line-clamp-2 text-xs text-text-muted">{list.description}</p>}
                    <div className="mt-1 flex items-center justify-between text-xs text-text-subtle">
                      <span>{list.itemIds.length} içerik</span>
                      {list.itemIds.length > 0 && <span>{watched}/{list.itemIds.length} izlendi</span>}
                    </div>
                    {list.itemIds.length > 0 && (
                      <div className="h-1 overflow-hidden rounded-full bg-surface-2">
                        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                </Link>
                <button
                  type="button"
                  aria-label={`${list.name} listesini sil`}
                  onClick={() => setDeleteTarget(list.id)}
                  className="absolute right-2 top-2 rounded-full bg-black/50 p-2 text-white/80 opacity-0 backdrop-blur transition-opacity hover:text-danger focus-visible:opacity-100 group-hover:opacity-100 max-lg:opacity-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onOpenChange={setCreateOpen} title="Yeni liste oluştur">
        <div className="flex flex-col gap-3">
          <Input label="Liste adı" value={name} onChange={(e) => setName(e.target.value)} placeholder="Örn. En İyi 10 Filmim" />
          <Textarea label="Açıklama (opsiyonel)" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          <Button onClick={handleCreate} disabled={!name.trim()} className="self-end">
            Oluştur
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Liste silinsin mi?"
        description="Bu liste kalıcı olarak silinecek. İçindeki filmler/diziler kitaplığından kaldırılmaz."
        onConfirm={() => deleteTarget && useListsStore.getState().deleteList(deleteTarget)}
      />
    </div>
  )
}
