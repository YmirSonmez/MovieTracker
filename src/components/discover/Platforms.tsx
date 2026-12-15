import { useState } from 'react'
import { MonitorPlay, Check } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import { isLiveDataConfigured } from '@/api/tmdb/client'
import { platforms } from '@/api/tmdb/subscriptions'
import { useQuery } from '@/services/queryCache'
import { Button, Modal } from '@/components/ui'
import type { WatchProvider } from '@/types/media'

const key = 'movietracker.platforms.tr'
function saved(): WatchProvider[] {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(data) ? data.filter(p => Number.isInteger(p?.id) && typeof p.name === 'string') : []
  } catch { return [] }
}

export function usePlatforms() {
  const [params, setParams] = useSearchParams()
  const [chosen, setChosen] = useState(saved)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(chosen)
  const [search, setSearch] = useState('')
  const live = isLiveDataConfigured()
  const active = live && chosen.length > 0 && params.get('mine') === '1'
  const list = useQuery(open ? { key: 'live:platforms:TR', fetch: platforms, staleAfter: 86400000, persist: true } : null)

  function toggle(enabled: boolean) {
    const next = new URLSearchParams(params)
    if (enabled) next.set('mine', '1')
    else next.delete('mine')
    setParams(next, { replace: true })
  }

  function edit() {
    setSearch('')
    setDraft(chosen)
    setOpen(true)
  }

  const controls = live && (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant={active ? 'primary' : 'secondary'} size="sm" aria-pressed={active}
        onClick={() => chosen.length ? toggle(!active) : edit()}>
        <MonitorPlay size={16} /> {chosen.length ? 'Platformlarım (' + chosen.length + ')' : 'Platformlarını seç'}
      </Button>
      {chosen.length > 0 && <Button variant="ghost" size="sm" onClick={edit}>Düzenle</Button>}
      {active && <span className="text-xs text-text-muted">{chosen.map(p => p.name).join(' · ')} — Türkiye · JustWatch / TMDB</span>}
      <Modal open={open} onOpenChange={setOpen} title="Platformlarım"
        description="Türkiye’de abonelikle izleyebileceğin yapımları filtrele. Seçimlerin bu tarayıcıda saklanır. Kaynak: JustWatch / TMDB."
        footer={<>
          <Button variant="ghost" onClick={() => setDraft([])}>Temizle</Button>
          <Button onClick={() => {
            try { localStorage.setItem(key, JSON.stringify(draft)) } catch { /* Session only */ }
            setChosen(draft)
            toggle(draft.length > 0)
            setOpen(false)
          }}>{draft.length ? 'Uygula (' + draft.length + ')' : 'Filtreyi kaldır'}</Button>
        </>}>
        <input aria-label="Platform ara" placeholder="Platform ara" value={search} onChange={e => setSearch(e.target.value)}
          className="mb-3 w-full rounded-lg bg-surface-2 px-3 py-2" />
        <div className="max-h-[40dvh] overflow-auto">
          {list.isLoading && 'Platformlar yükleniyor…'}
          {Boolean(list.error) && <Button onClick={list.refetch}>Yüklenemedi, tekrar dene</Button>}
          {list.data?.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase())).map(p => {
            const selected = draft.some(d => d.id === p.id)
            return <button key={p.id} aria-pressed={selected}
              className="flex w-full items-center gap-3 rounded-lg p-2 text-left text-sm hover:bg-surface-2 aria-pressed:text-accent"
              onClick={() => setDraft(selected ? draft.filter(d => d.id !== p.id) : [...draft, p])}>
              {p.logoPath && <img loading="lazy" alt="" src={p.logoPath} className="size-8 rounded-lg" />}
              {p.name}{selected && <Check className="ml-auto size-4" />}
            </button>
          })}
        </div>
      </Modal>
    </div>
  )
  return { controls, ids: active ? chosen.map(p => p.id) : undefined }
}
