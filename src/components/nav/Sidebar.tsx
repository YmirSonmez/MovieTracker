import { NavLink } from 'react-router-dom'
import { PRIMARY_NAV } from './navItems'
import { cn } from '@/utils/cn'

export function Sidebar() {
  return (
    <nav aria-label="Ana gezinme" className="flex w-56 shrink-0 flex-col gap-0.5 py-2">
      {PRIMARY_NAV.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/'}
          className={({ isActive }) =>
            cn(
              'group relative flex items-center gap-3 rounded-full px-4 py-2.5 text-sm font-medium transition-colors',
              isActive
                ? 'bg-accent/12 text-accent before:absolute before:left-0 before:top-1/2 before:h-5 before:w-1 before:-translate-y-1/2 before:rounded-full before:bg-accent'
                : 'text-text-muted hover:bg-surface-2/80 hover:text-text',
            )
          }
        >
          <item.icon className="h-5 w-5 shrink-0 transition-transform group-hover:scale-105" strokeWidth={1.75} />
          <span className="flex-1">{item.label}</span>
          {item.comingSoon && (
            <span className="rounded-full border border-border px-1.5 py-px text-[9px] font-semibold uppercase tracking-wide text-text-subtle">yakında</span>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
