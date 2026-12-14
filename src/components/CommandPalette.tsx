import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { BarChart3, Bookmark, Calendar, Compass, CornerDownLeft, Dices, Layers, LayoutGrid, Library, Loader2, Search, Settings, Sparkles, Star, type LucideIcon } from 'lucide-react'
import { queries, useQuery } from '@/services'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { openPicker } from '@/store/pickerStore'
import { useLibraryStore } from '@/store/libraryStore'
import { Z_INDEX } from '@/utils/constants'
import { ROUTES } from '@/utils/routes'
import { cn } from '@/utils/cn'
import { matchesSearch } from '@/utils/text'
import { wrappedYears } from '@/utils/wrapped'
import type { MediaSummary } from '@/types/media'

interface Action {
  id: string
  label: string
  icon: LucideIcon
  hint?: string
  run: (navigate: ReturnType<typeof useNavigate>) => void
}

const ACTIONS: Action[] = [
  { id: 'pick', label: 'Ne izlesem? - rastgele seç', icon: Dices, hint: 'N', run: () => openPicker() },
  { id: 'swipe', label: 'Hızlı Tara - kaydırarak kitaplığını doldur', icon: Layers, run: (nav) => nav(ROUTES.swipe) },
  { id: 'discover', label: 'Keşfet', icon: Compass, hint: 'D', run: (nav) => nav(ROUTES.discover) },
  { id: 'library', label: 'Kitaplığım', icon: Library, hint: 'L', run: (nav) => nav(ROUTES.library) },
  { id: 'watchlist', label: 'İzleme Listesi', icon: Bookmark, hint: 'W', run: (nav) => nav(ROUTES.watchlist) },
  { id: 'calendar', label: 'Takvim', icon: Calendar, hint: 'T', run: (nav) => nav(ROUTES.calendar) },
  { id: 'stats', label: 'İstatistikler', icon: BarChart3, hint: 'S', run: (nav) => nav(ROUTES.statistics) },
  { id: 'rate', label: 'Hızlı Puanla - izleyip puanlamadıkların', icon: Star, run: (nav) => nav(ROUTES.rate) },
  { id: 'wall', label: 'Kapak Duvarı - izlediklerin tek bakışta', icon: LayoutGrid, run: (nav) => nav(ROUTES.wall) },
  {
    id: 'wrapped',
    label: 'Yılın özeti - hikâye olarak izle',
    icon: Sparkles,
    run: (nav) => {
      const { watchRecords, episodeProgress } = useLibraryStore.getState()
      nav(ROUTES.wrapped(wrappedYears(watchRecords, episodeProgress)[0] ?? new Date().getFullYear()))
    },
  },
  { id: 'settings', label: 'Ayarlar', icon: Settings, run: (nav) => nav(ROUTES.settings) },
]

type Item = { kind: 'media'; media: MediaSummary } | { kind: 'action'; action: Action } | { kind: 'search'; query: string }

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * ⌘K / "/" : type to see live results right here (arrow keys + Enter to
 * open one), or jump anywhere in the app. Enter on the search row opens
 * the full search page.
 */
export function CommandPalette({ open, onOpenChange }: CommandPaletteProps) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const entries = useLibraryStore((s) => s.entries)
  const trimmed = query.trim()
  const debounced = useDebouncedValue(trimmed, 200)
  const search = useQuery(open && debounced.length >= 2 ? queries.search(debounced) : null)

  useEffect(() => {
    if (open) {
      setQuery('')
      setActive(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  const items = useMemo<Item[]>(() => {
    const out: Item[] = []
    if (trimmed) {
      out.push({ kind: 'search', query: trimmed })
      const media = search.data ? [...search.data.movies, ...search.data.shows].sort((a, b) => (b.voteAverage ?? 0) - (a.voteAverage ?? 0)) : []
      for (const m of media.slice(0, 6)) out.push({ kind: 'media', media: m })
      for (const action of ACTIONS) if (matchesSearch(action.label, trimmed)) out.push({ kind: 'action', action })
    } else {
      for (const action of ACTIONS) out.push({ kind: 'action', action })
    }
    return out
  }, [trimmed, search.data])

  useEffect(() => setActive(0), [trimmed])
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function run(item: Item) {
    onOpenChange(false)
    if (item.kind === 'search') navigate(`${ROUTES.search}?q=${encodeURIComponent(item.query)}`)
    else if (item.kind === 'media') navigate(item.media.mediaType === 'movie' ? ROUTES.movieDetail(item.media.id) : ROUTES.showDetail(item.media.id))
    else item.action.run(navigate)
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((i) => Math.min(items.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const item = items[active]
      if (item) run(item)
    }
  }

  const loading = Boolean(trimmed.length >= 2 && (search.isLoading || debounced !== trimmed))
  const firstActionIndex = items.findIndex((i) => i.kind === 'action')

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 bg-black/60 backdrop-blur-sm data-[state=open]:animate-[fade-in_150ms_ease-out]"
          style={{ zIndex: Z_INDEX.modalOverlay }}
        />
        <Dialog.Content
          className="fixed left-1/2 top-[10vh] w-[min(94vw,36rem)] -translate-x-1/2 overflow-hidden overscroll-contain rounded-lg border border-border bg-surface shadow-2xl shadow-black/50 data-[state=open]:animate-[fade-in_150ms_ease-out]"
          style={{ zIndex: Z_INDEX.commandPalette }}
          aria-describedby={undefined}
          onKeyDown={onKeyDown}
        >
          <Dialog.Title className="sr-only">Hızlı arama ve gezinme</Dialog.Title>
          <div className="flex items-center gap-3 border-b border-border px-4">
            {loading ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" /> : <Search className="h-4 w-4 shrink-0 text-text-subtle" />}
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Film, dizi ara ya da bir yere git…"
              aria-label="Film, dizi ara ya da bir yere git"
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={items[active] ? `palette-item-${active}` : undefined}
              data-no-focus-ring
              className="h-14 flex-1 bg-transparent text-sm text-text outline-none placeholder:text-text-subtle"
            />
            <kbd className="hidden shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] text-text-subtle sm:block">esc</kbd>
          </div>

          <div ref={listRef} id="palette-list" role="listbox" className="max-h-[60vh] overflow-y-auto p-2">
            {items.map((item, index) => {
              const isActive = index === active
              const common = {
                id: `palette-item-${index}`,
                role: 'option' as const,
                'aria-selected': isActive,
                'data-index': index,
                onMouseMove: () => setActive(index),
                onClick: () => run(item),
                className: cn(
                  'flex w-full cursor-pointer items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-text transition-colors',
                  isActive ? 'bg-surface-2' : 'hover:bg-surface-2/60',
                ),
              }
              const heading =
                index === firstActionIndex ? (
                  <p key={`h-${index}`} className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-text-subtle first:pt-1">
                    {trimmed ? 'Komutlar' : 'Hızlı erişim'}
                  </p>
                ) : index === 1 && item.kind === 'media' ? (
                  <p key={`h-${index}`} className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-text-subtle">
                    Sonuçlar
                  </p>
                ) : null

              if (item.kind === 'search') {
                return (
                  <div key="search" {...common}>
                    <Search className="h-4 w-4 text-text-subtle" />
                    <span className="min-w-0 flex-1 truncate">
                      Tüm sonuçlar: <span className="font-semibold">“{item.query}”</span>
                    </span>
                    {isActive && <CornerDownLeft className="h-3.5 w-3.5 text-text-subtle" />}
                  </div>
                )
              }
              if (item.kind === 'media') {
                const m = item.media
                const status = entries[m.id]?.status
                return (
                  <div key={m.id}>
                    {heading}
                    <div {...common}>
                      <span className="h-12 w-8 shrink-0 overflow-hidden rounded-sm bg-surface-2">
                        {m.posterPath && <img src={m.posterPath.replace('/w500/', '/w92/')} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{m.title}</span>
                        <span className="flex items-center gap-1.5 text-xs text-text-subtle">
                          {m.mediaType === 'tv' ? 'Dizi' : 'Film'}
                          {m.year && <> · {m.year}</>}
                          {m.voteAverage != null && m.voteAverage > 0 && (
                            <>
                              {' '}
                              · <Star className="h-3 w-3 text-accent" fill="currentColor" />
                              <span className="font-mono">{m.voteAverage.toFixed(1)}</span>
                            </>
                          )}
                        </span>
                      </span>
                      {status === 'completed' && <span className="rounded-full bg-success/15 px-2 py-0.5 text-[10px] font-semibold text-success">İzlendi</span>}
                      {status === 'watching' && <span className="rounded-full bg-info/15 px-2 py-0.5 text-[10px] font-semibold text-info">Devam ediyor</span>}
                      {status === 'planned' && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold text-accent">Listende</span>}
                    </div>
                  </div>
                )
              }
              const { action } = item
              return (
                <div key={action.id}>
                  {heading}
                  <div {...common}>
                    <action.icon className={cn('h-4 w-4', action.id === 'pick' ? 'text-accent' : 'text-text-subtle')} />
                    <span className="flex-1">{action.label}</span>
                    {action.hint && (
                      <kbd className="hidden rounded border border-border px-1.5 py-0.5 font-mono text-[10px] text-text-subtle sm:block">{action.hint}</kbd>
                    )}
                  </div>
                </div>
              )
            })}
            {trimmed.length >= 2 && !loading && search.data && items.every((i) => i.kind !== 'media') && (
              <p className="px-3 py-3 text-sm text-text-subtle">Film ya da dizi bulunamadı.</p>
            )}
          </div>

          <div className="hidden items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-text-subtle sm:flex">
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border px-1 font-mono">↑↓</kbd> gezin
            </span>
            <span className="flex items-center gap-1">
              <kbd className="rounded border border-border px-1 font-mono">↵</kbd> aç
            </span>
            <span className="ml-auto">Tüm kısayollar için <kbd className="font-mono">?</kbd></span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
