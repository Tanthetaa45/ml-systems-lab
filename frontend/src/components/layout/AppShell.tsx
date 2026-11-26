import { NavLink, Outlet } from 'react-router'

import { cn } from '@/utils/cn'

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/papers', label: 'Papers', end: false },
  { to: '/experiments', label: 'Experiments', end: false },
  { to: '/compare', label: 'Compare', end: false },
] as const

/** Layout route: persistent sidebar, with the matched child route rendered into <Outlet/>. */
export function AppShell() {
  return (
    <div className="flex min-h-screen bg-neutral-50 text-neutral-900">
      <aside className="w-56 shrink-0 border-r border-neutral-200 bg-white px-3 py-6">
        <div className="mb-8 px-3 text-sm font-semibold tracking-tight">ML Systems Lab</div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-md px-3 py-2 text-sm text-neutral-600 hover:bg-neutral-100',
                  isActive && 'bg-neutral-100 font-medium text-neutral-900',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main className="flex-1 px-10 py-8">
        <Outlet />
      </main>
    </div>
  )
}
