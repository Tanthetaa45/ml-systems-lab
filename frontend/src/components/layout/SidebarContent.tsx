/*
 * WHAT THIS FILE IS FOR
 * What's inside the sidebar: the logo, the main navigation, a "New experiment" shortcut and a live
 * system-status card. Shared by the desktop sidebar and the mobile drawer (onNavigate lets the
 * drawer close itself after a link is clicked).
 *
 * ON THE FRONTEND
 *   The glass column on the left of every page (or the slide-in menu on phones).
 */
import { Plus } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { type BackendState, useBackendHealth } from '@/hooks/useBackendHealth'
import { cn } from '@/utils/cn'

import { NAV_ITEMS } from './nav'

const BACKEND_LABEL: Record<BackendState, { text: string; tone: DotTone }> = {
  checking: { text: 'Checking…', tone: 'muted' },
  up: { text: 'Operational', tone: 'ok' },
  down: { text: 'Degraded', tone: 'warn' },
  unreachable: { text: 'Unreachable', tone: 'bad' },
}

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const { state, data } = useBackendHealth()
  const backend = BACKEND_LABEL[state]
  const dbStatus = data?.components?.db?.status

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <Link to="/" onClick={onNavigate} className="group flex items-center gap-3 px-3 py-2">
        <span className="relative flex size-9 items-center justify-center rounded-xl bg-linear-to-br from-violet-500 via-fuchsia-500 to-cyan-400 shadow-lg shadow-violet-500/30 transition-transform duration-300 group-hover:scale-105 group-hover:rotate-3">
          <svg viewBox="0 0 24 24" className="size-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M5 18V6l7 8 7-8v12" />
          </svg>
        </span>
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-tight">ML Systems Lab</span>
          <span className="block text-xs text-zinc-500">Research platform</span>
        </span>
      </Link>

      {/* Main navigation */}
      <div className="mt-8 px-3 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">Workspace</div>
      <nav aria-label="Main" className="mt-2 flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                  isActive
                    ? 'bg-linear-to-r from-violet-500/15 to-fuchsia-500/5 text-zinc-950 ring-1 ring-violet-500/20 dark:text-white'
                    : 'text-zinc-600 hover:bg-zinc-900/[0.04] hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/[0.04] dark:hover:text-white',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span aria-hidden className="absolute top-1/2 -left-3 h-5 w-1 -translate-y-1/2 rounded-r-full bg-linear-to-b from-violet-500 to-cyan-400 shadow-[0_0_12px_rgb(139_92_246/0.8)]" />
                  )}
                  <Icon
                    className={cn(
                      'size-[18px] transition-colors',
                      isActive ? 'text-violet-600 dark:text-violet-400' : 'text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-300',
                    )}
                    aria-hidden
                  />
                  {item.label}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <div className="mt-8 px-3 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">Shortcuts</div>
      <Link
        to="/experiments/new"
        onClick={onNavigate}
        className="mt-2 flex items-center gap-3 rounded-xl border border-dashed border-zinc-900/15 px-3 py-2.5 text-sm font-medium text-zinc-600 transition-colors hover:border-violet-500/50 hover:text-violet-700 dark:border-white/15 dark:text-zinc-400 dark:hover:text-violet-300"
      >
        <Plus className="size-[18px]" aria-hidden />
        New experiment
      </Link>

      {/* Live status card, pinned to the bottom */}
      <div className="mt-auto rounded-xl border border-zinc-900/5 bg-white/40 p-3.5 dark:border-white/5 dark:bg-white/[0.02]">
        <div className="text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">System</div>
        <ul className="mt-2.5 space-y-2 text-sm">
          <li className="flex items-center justify-between">
            <span className="text-zinc-600 dark:text-zinc-400">Backend</span>
            <span className="flex items-center gap-2 font-medium">
              <StatusDot tone={backend.tone} pulse={state === 'up'} />
              {backend.text}
            </span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-zinc-600 dark:text-zinc-400">Database</span>
            <span className="flex items-center gap-2 font-medium">
              <StatusDot tone={dbStatus === 'UP' ? 'ok' : 'muted'} />
              {dbStatus ?? '—'}
            </span>
          </li>
          <li className="flex items-center justify-between">
            <span className="text-zinc-600 dark:text-zinc-400">Worker</span>
            <span className="flex items-center gap-2 text-zinc-500">
              <StatusDot tone="muted" />
              M2b
            </span>
          </li>
        </ul>
      </div>
    </div>
  )
}
