/*
 * WHAT THIS FILE IS FOR
 * The layout around every page: a full-height sidebar on desktop (collapsible to an icon rail;
 * the choice is remembered in localStorage), a slide-in drawer on mobile, a 48px top bar, the page
 * itself (<Outlet/>), and the ⌘K command palette. It also owns the global ⌘K / Ctrl+K shortcut and
 * scrolls to the top on navigation.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   router.tsx makes AppShell the parent of every route -> React Router renders the matching page
 *   into <Outlet/>; the shell stays mounted while you navigate.
 *
 * ON THE FRONTEND
 *   ┌ sidebar ┐┌──────── top bar: Lab / Papers   [Search ⌘K]  ☀ ┐
 *   │ ML  «   ││                                                  │
 *   │ nav     ││                 page content                     │
 *   │ status  ││                 (max 80rem wide)                 │
 *   └─────────┘└──────────────────────────────────────────────────┘
 */
import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { CommandPalette } from '@/components/common/CommandPalette'
import { cn } from '@/utils/cn'

import { MobileNav } from './MobileNav'
import { SidebarContent } from './SidebarContent'
import { Topbar } from './Topbar'

const COLLAPSED_KEY = 'mlsl.sidebar.collapsed' // localStorage key: remembers the rail across visits

export function AppShell() {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  // Lazy initial state: read localStorage once on mount, not on every render.
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === 'true')
  const { pathname } = useLocation()

  // Stable callbacks: children put them in effect dependency lists.
  const closePalette = useCallback(() => setPaletteOpen(false), [])
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), [])
  const toggleCollapsed = useCallback(() => {
    setCollapsed((current) => {
      localStorage.setItem(COLLAPSED_KEY, String(!current))
      return !current
    })
  }, [])

  // Global ⌘K / Ctrl+K toggles the command palette from anywhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault() // stop the browser's own Ctrl+K (focus address bar)
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // A new page starts at the top (React Router keeps the old scroll position otherwise).
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar: sticky full height; width animates between rail (w-14) and full (w-56). */}
      <aside
        className={cn(
          'sticky top-0 hidden h-screen shrink-0 border-r border-line bg-surface transition-[width] duration-200 ease-out lg:block',
          collapsed ? 'w-14' : 'w-56',
        )}
      >
        <SidebarContent collapsed={collapsed} onToggleCollapsed={toggleCollapsed} />
      </aside>

      {/* Mobile drawer: only mounted while open. */}
      {mobileNavOpen && <MobileNav onClose={closeMobileNav} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMobileNavOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet /> {/* the current route's page */}
        </main>
      </div>

      {paletteOpen && <CommandPalette onClose={closePalette} />}
    </div>
  )
}
