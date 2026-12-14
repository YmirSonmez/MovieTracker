import { useEffect, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import * as Dialog from '@radix-ui/react-dialog'
import { BarChart3, Bookmark, Calendar, Compass, Dices, Heart, Home, Layers, LayoutGrid, Library as LibraryIcon, ListVideo, Settings, User } from 'lucide-react'
import { openPicker } from '@/store/pickerStore'
import { ROUTES } from '@/utils/routes'
import { Z_INDEX } from '@/utils/constants'
import { cn } from '@/utils/cn'

const TABS = [
  { label: 'Ana Sayfa', path: ROUTES.home, icon: Home },
  { label: 'Keşfet', path: ROUTES.discover, icon: Compass },
  { label: 'Kitaplık', path: ROUTES.library, icon: LibraryIcon },
  { label: 'Listem', path: ROUTES.watchlist, icon: Bookmark },
]

const MORE = [
  { label: 'Hızlı Tara', path: ROUTES.swipe, icon: Layers },
  { label: 'Takvim', path: ROUTES.calendar, icon: Calendar },
  { label: 'İstatistikler', path: ROUTES.statistics, icon: BarChart3 },
  { label: 'Kapak Duvarı', path: ROUTES.wall, icon: LayoutGrid },
  { label: 'Listelerim', path: ROUTES.lists, icon: ListVideo },
  { label: 'Favoriler', path: ROUTES.favorites, icon: Heart },
  { label: 'Profil', path: ROUTES.profile, icon: User },
  { label: 'Ayarlar', path: ROUTES.settings, icon: Settings },
]

/** Phone navigation: the four most used sections as tabs, everything else
 * in a "Daha" sheet that slides up from the bottom. */
export function BottomNav() {
  const [moreOpen, setMoreOpen] = useState(false)
  const { pathname } = useLocation()
  const moreActive = MORE.some((m) => pathname.startsWith(m.path))

  useEffect(() => setMoreOpen(false), [pathname])

  const tabClass = (active: boolean) =>
    cn('group flex min-w-[3.5rem] flex-col items-center gap-0.5 px-2 py-0.5 text-[11px] font-medium transition-colors', active ? 'text-accent' : 'text-text-subtle')
  const iconWrap = (active: boolean) => cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', active && 'bg-accent/15')

  return (
    <>
      <nav
        aria-label="Alt gezinme"
        className="fixed inset-x-0 bottom-0 flex items-center justify-around border-t border-border/60 bg-surface/80 py-1.5 backdrop-blur-xl backdrop-saturate-150 lg:hidden"
        style={{ zIndex: Z_INDEX.mobileBottomNav, paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
      >
        {TABS.map((item) => (
          <NavLink key={item.path} to={item.path} end={item.path === '/'} className={({ isActive }) => tabClass(isActive)}>
            {({ isActive }) => (
              <>
                <span className={iconWrap(isActive)}>
                  <item.icon className="h-5 w-5" strokeWidth={isActive ? 2.1 : 1.75} />
                </span>
                {item.label}
              </>
            )}
          </NavLink>
        ))}
        <button type="button" onClick={() => setMoreOpen(true)} className={tabClass(moreActive || moreOpen)} aria-haspopup="dialog">
          <span className={iconWrap(moreActive || moreOpen)}>
            <LayoutGrid className="h-5 w-5" strokeWidth={moreActive ? 2.1 : 1.75} />
          </span>
          Daha
        </button>
      </nav>

      <Dialog.Root open={moreOpen} onOpenChange={setMoreOpen}>
        <Dialog.Portal>
          <Dialog.Overlay
            className="fixed inset-0 bg-black/60 backdrop-blur-sm data-[state=open]:animate-[fade-in_150ms_ease-out] lg:hidden"
            style={{ zIndex: Z_INDEX.modalOverlay }}
          />
          <Dialog.Content
            aria-describedby={undefined}
            className="sheet-up fixed inset-x-0 bottom-0 rounded-t-[22px] border-t border-border bg-surface px-4 pt-3 shadow-2xl lg:hidden"
            style={{ zIndex: Z_INDEX.modal, paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-border" aria-hidden="true" />
            <Dialog.Title className="sr-only">Diğer bölümler</Dialog.Title>
            <button
              type="button"
              onClick={() => {
                setMoreOpen(false)
                openPicker()
              }}
              className="mb-3 flex w-full items-center gap-3 rounded-lg border border-accent/30 bg-accent/10 px-4 py-3 text-left"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Dices className="h-5 w-5" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-text">Ne izlesem?</span>
                <span className="block text-xs text-text-muted">Listenden rastgele bir şey seç</span>
              </span>
            </button>
            <div className="grid grid-cols-3 gap-2">
              {MORE.map((item) => {
                const active = pathname.startsWith(item.path)
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={cn(
                      'flex flex-col items-center gap-2 rounded-lg border px-2 py-4 text-xs font-medium transition-colors',
                      active ? 'border-accent/40 bg-accent/10 text-accent' : 'border-border bg-surface-2/50 text-text-muted active:bg-surface-2',
                    )}
                  >
                    <item.icon className="h-5 w-5" />
                    {item.label}
                  </Link>
                )
              })}
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  )
}
