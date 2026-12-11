import { NavLink } from 'react-router-dom'
import { MOBILE_NAV } from './navItems'
import { Z_INDEX } from '@/utils/constants'
import { cn } from '@/utils/cn'

export function BottomNav() {
  return (
    <nav
      aria-label="Alt gezinme"
      className="fixed inset-x-0 bottom-0 flex items-center justify-around border-t border-border/60 bg-surface/80 py-1.5 backdrop-blur-xl backdrop-saturate-150 lg:hidden"
      style={{ zIndex: Z_INDEX.mobileBottomNav, paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}
    >
      {MOBILE_NAV.map((item) => (
        <NavLink
          key={item.path}
          to={item.path}
          end={item.path === '/'}
          className={({ isActive }) =>
            cn(
              'group flex min-w-[3.5rem] flex-col items-center gap-0.5 px-2 py-0.5 text-[11px] font-medium transition-colors',
              isActive ? 'text-accent' : 'text-text-subtle',
            )
          }
        >
          {({ isActive }) => (
            <>
              <span className={cn('flex h-7 w-12 items-center justify-center rounded-full transition-colors', isActive && 'bg-accent/15')}>
                <item.icon className="h-5 w-5" strokeWidth={isActive ? 2.1 : 1.75} />
              </span>
              {item.label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}
