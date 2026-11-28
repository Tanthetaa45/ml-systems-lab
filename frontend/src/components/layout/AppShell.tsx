/*
 * WHAT THIS FILE IS FOR
 * The layout around every page: aurora background, scroll-progress line, floating glass sidebar
 * (desktop) or slide-in drawer (mobile), sticky top bar, the page itself (<Outlet/>), a footer, and
 * the ⌘K command palette. It also owns the global ⌘K / Ctrl+K shortcut.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   router.tsx makes AppShell the parent of every route -> React Router renders the matching page
 *   into <Outlet/>; the shell stays mounted while you navigate.
 *
 * ON THE FRONTEND
 *   ┌─ sidebar ─┐ ┌──────── top bar (glass on scroll) ────────┐
 *   │ logo      │ │ Lab / Papers     [Search ⌘K] [● online] ☀ │
 *   │ nav       │ ├───────────────────────────────────────────┤
 *   │ shortcuts │ │                 page content               │
 *   │ status    │ │                   footer                   │
 *   └───────────┘ └───────────────────────────────────────────┘
 */
import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router'

import { AuroraBackground } from '@/components/common/AuroraBackground'
import { CommandPalette } from '@/components/common/CommandPalette'
import { ScrollProgress } from '@/components/common/ScrollProgress'

import { MobileNav } from './MobileNav'
import { SidebarContent } from './SidebarContent'
import { Topbar } from './Topbar'

export function AppShell() {
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const { pathname } = useLocation()

  const closePalette = useCallback(() => setPaletteOpen(false), [])
  const closeMobileNav = useCallback(() => setMobileNavOpen(false), [])

  // Global ⌘K / Ctrl+K toggles the command palette from anywhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  // Start each new page at the top.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' }) // not smooth: a new page should just start at the top
  }, [pathname])

  return (
    <div className="relative min-h-screen">
      <AuroraBackground />
      <ScrollProgress />

      <aside className="glass fixed inset-y-3 left-3 z-30 hidden w-64 rounded-2xl p-4 lg:block">
        <SidebarContent />
      </aside>

      {mobileNavOpen && <MobileNav onClose={closeMobileNav} />}

      <div className="flex min-h-screen flex-col lg:pl-[17.5rem]">
        <Topbar onOpenMenu={() => setMobileNavOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />
        {/* key=pathname re-mounts the page so its entrance animation plays on every navigation. */}
        <main key={pathname} className="animate-in fade-in-0 slide-in-from-bottom-2 mx-auto w-full max-w-6xl flex-1 px-4 py-8 duration-500 sm:px-6 lg:px-10 lg:py-10">
          <Outlet />
        </main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6 lg:px-10">
          <div className="flex flex-col gap-2 border-t border-zinc-900/5 pt-6 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between dark:border-white/5">
            <span>ML Systems Lab · every number carries its evidence class</span>
            <span className="font-mono">v0.1.0 · Milestone 2a</span>
          </div>
        </footer>
      </div>

      {paletteOpen && <CommandPalette onClose={closePalette} />}
    </div>
  )
}
