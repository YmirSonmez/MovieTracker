import { Eye, EyeOff } from 'lucide-react'
import { useProfileStore } from '@/store/profileStore'
import { useHideSeen } from '@/hooks/useSeenFilter'
import { cn } from '@/utils/cn'

/** One-tap switch, right where the lists are, for the "hide what I've
 * already watched" setting (also in Settings). */
export function HideSeenToggle({ hiddenCount, className }: { hiddenCount?: number; className?: string }) {
  const hide = useHideSeen()
  const Icon = hide ? EyeOff : Eye
  return (
    <button
      type="button"
      role="switch"
      aria-checked={hide}
      onClick={() => void useProfileStore.getState().updateSettings({ hideWatchedInDiscover: !hide })}
      title={hide ? 'İzlediklerin gizleniyor - göstermek için dokun' : 'İzlediklerin de gösteriliyor - gizlemek için dokun'}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors',
        hide ? 'border-accent/40 bg-accent/15 text-accent' : 'border-border bg-surface text-text-muted hover:text-text',
        className,
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {hide ? 'İzlediklerim gizli' : 'İzlediklerim görünür'}
      {hide && hiddenCount ? <span className="font-mono opacity-80">· {hiddenCount}</span> : null}
    </button>
  )
}
