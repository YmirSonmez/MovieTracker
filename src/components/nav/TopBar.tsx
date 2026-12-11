import { Search } from 'lucide-react'
import { Logo } from './Logo'
import { ProfileMenu } from './ProfileMenu'
import { SyncIndicator } from './SyncIndicator'
import { Z_INDEX } from '@/utils/constants'

interface TopBarProps {
  onOpenSearch: () => void
}

export function TopBar({ onOpenSearch }: TopBarProps) {
  return (
    <header
      className="sticky top-0 flex h-16 items-center gap-3 border-b border-border/60 bg-bg/75 px-4 backdrop-blur-xl backdrop-saturate-150 sm:gap-4 sm:px-6"
      style={{ zIndex: Z_INDEX.stickyNav }}
    >
      <Logo />
      <button
        type="button"
        onClick={onOpenSearch}
        aria-label="Film, dizi veya kişi ara"
        className="@container flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full border border-border bg-surface/70 px-4 text-sm text-text-subtle shadow-inner shadow-black/10 transition-colors hover:border-text-subtle/50 hover:bg-surface sm:max-w-md"
      >
        <Search className="h-4 w-4 shrink-0" />
        {/* Dropped entirely when the pill is squeezed (e.g. next to the
            "Bağlan" chip on a phone) rather than truncated to "F…". */}
        <span className="hidden truncate @[7.5rem]:block">Film, dizi veya kişi ara…</span>
        <kbd className="ml-auto hidden shrink-0 rounded border border-border px-1.5 py-0.5 text-[10px] sm:block">⌘K</kbd>
      </button>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
        <SyncIndicator />
        <ProfileMenu />
      </div>
    </header>
  )
}
