import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Dumbbell, MoreHorizontal, X } from 'lucide-react'
import { MOBILE_PRIMARY, NAV_ITEMS } from './nav'
import { useAppData } from '../../hooks/useAppData'
import { useNow } from '../../hooks/useNow'
import { formatDuration } from '../../utils/date'
import { cn } from '../../utils/cn'

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-fg">
        <Dumbbell size={18} strokeWidth={2.5} />
      </div>
      <div className="leading-tight">
        <div className="text-[15px] font-bold tracking-tight">Overload</div>
        <div className="text-[11px] text-muted">Gym Tracker</div>
      </div>
    </div>
  )
}

function ActiveWorkoutPill({ compact = false }: { compact?: boolean }) {
  const { data } = useAppData()
  const active = data.activeWorkout
  const now = useNow(1000, !!active)
  const { pathname } = useLocation()
  if (!active || pathname === '/workout') return null
  return (
    <NavLink
      to="/workout"
      className={cn(
        'flex items-center gap-2 rounded-xl bg-accent-soft px-3 py-2 text-sm font-medium text-accent transition hover:bg-accent hover:text-accent-fg',
        compact && 'text-xs',
      )}
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent opacity-60" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-accent" />
      </span>
      <span className="truncate">{active.workoutName}</span>
      <span className="ml-auto tabular">{formatDuration((now - active.startedAt) / 1000)}</span>
    </NavLink>
  )
}

export function AppLayout() {
  const [moreOpen, setMoreOpen] = useState(false)
  const { pathname } = useLocation()
  const { storageIssues } = useAppData()
  const primary = NAV_ITEMS.filter((n) => MOBILE_PRIMARY.includes(n.to))
  const secondary = NAV_ITEMS.filter((n) => !MOBILE_PRIMARY.includes(n.to))
  const moreActive = secondary.some((n) => (n.to === '/' ? pathname === '/' : pathname.startsWith(n.to)))

  return (
    <div className="min-h-dvh lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface/60 px-4 py-6 lg:flex">
        <div className="px-2">
          <Brand />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:bg-surface-2/60 hover:text-fg',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Icon size={18} className={isActive ? 'text-accent' : 'text-faint group-hover:text-muted'} />
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <ActiveWorkoutPill />
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-bg/85 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Brand />
        <div className="max-w-[55%]">
          <ActiveWorkoutPill compact />
        </div>
      </header>

      <main className="min-w-0 flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        <div className="mx-auto max-w-6xl">
          {storageIssues.length > 0 && (
            <div className="mb-4 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
              {storageIssues.map((s, i) => (
                <p key={i}>{s}</p>
              ))}
            </div>
          )}
          <Outlet />
        </div>
      </main>

      {/* Mobile bottom navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5">
          {primary.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setMoreOpen(false)}
              className={({ isActive }) =>
                cn('flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium transition', isActive ? 'text-accent' : 'text-muted')
              }
            >
              <Icon size={21} />
              {label.split(' ')[0]}
            </NavLink>
          ))}
          <button
            onClick={() => setMoreOpen((o) => !o)}
            className={cn('flex flex-col items-center gap-1 py-2.5 text-[10px] font-medium', moreActive || moreOpen ? 'text-accent' : 'text-muted')}
          >
            {moreOpen ? <X size={21} /> : <MoreHorizontal size={21} />}
            More
          </button>
        </div>
      </nav>
      {moreOpen && (
        <>
          <div className="animate-fade fixed inset-0 z-30 bg-black/50 lg:hidden" onClick={() => setMoreOpen(false)} />
          <div className="animate-sheet fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-40 rounded-2xl border border-line bg-surface p-2 shadow-2xl lg:hidden">
            {secondary.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setMoreOpen(false)}
                className={({ isActive }) =>
                  cn('flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium', isActive ? 'bg-surface-2 text-accent' : 'text-fg')
                }
              >
                <Icon size={18} />
                {label}
              </NavLink>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
