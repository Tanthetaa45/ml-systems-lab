/*
 * WHAT THIS FILE IS FOR
 * What's inside the sidebar: the "ML" mark with a collapse button, the main navigation, a
 * "New experiment" shortcut, and live Backend/Database status at the bottom. Shared by the desktop
 * sidebar and the mobile drawer (onNavigate lets the drawer close itself after a click). When
 * collapsed, labels become screen-reader-only and only icons show.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   AppShell / MobileNav -> <SidebarContent /> -> useBackendHealth() polls GET /actuator/health.
 *
 * ON THE FRONTEND
 *   Left column: Dashboard · Papers · Experiments · Compare, then "Backend  Online / Database  Up".
 */
import { PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import { type BackendState, useBackendHealth } from '@/hooks/useBackendHealth'
import { cn } from '@/utils/cn'

import { NAV_ITEMS } from './nav'

const BACKEND_LABEL: Record<BackendState, { text: string; tone: DotTone }> = {
  checking: { text: 'Checking', tone: 'muted' },
  up: { text: 'Online', tone: 'ok' },
  down: { text: 'Degraded', tone: 'warn' },
  unreachable: { text: 'Offline', tone: 'bad' },
}

// Shared look for nav links and the New experiment link (32px rows, 13px text).
const itemClass =
  'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px] font-medium transition-colors duration-150'

interface SidebarContentProps {
  collapsed?: boolean
  onToggleCollapsed?: () => void
  onNavigate?: () => void
}

export function SidebarContent({ collapsed = false, onToggleCollapsed, onNavigate }: SidebarContentProps) {
  const { state, data } = useBackendHealth()
  const backend = BACKEND_LABEL[state]
  const dbUp = data?.components?.db?.status === 'UP' // Actuator's "db" health component

  return (
    <div className="flex h-full flex-col">
      {/* Brand row: same 48px height as the top bar so their borders line up. */}
      <div className={cn('flex h-12 shrink-0 items-center border-b border-line', collapsed ? 'justify-center' : 'gap-2 px-3')}>
        <Link to="/" onClick={onNavigate} className="flex min-w-0 items-center gap-2" aria-label="ML Systems Lab home">
          <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-fg font-mono text-[11px] font-semibold text-bg">
            ML
          </span>
          {!collapsed && <span className="truncate text-[13px] font-semibold">ML Systems Lab</span>}
        </Link>
        {onToggleCollapsed && !collapsed && (
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label="Collapse sidebar"
            className="ml-auto flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
          >
            <PanelLeftClose className="size-4" aria-hidden />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-2 py-3">
        {!collapsed && <div className="px-2.5 pb-1.5 text-[11px] font-medium text-fg-muted">Workspace</div>}
        <nav aria-label="Main" className="flex flex-col gap-px">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                title={collapsed ? item.label : undefined} // tooltip when only the icon shows
                className={({ isActive }) =>
                  cn(
                    itemClass,
                    collapsed && 'justify-center px-0',
                    isActive ? 'bg-surface-hover text-fg' : 'text-fg-muted hover:bg-surface-hover hover:text-fg',
                  )
                }
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {/* sr-only keeps the label for screen readers (and tests) when collapsed */}
                <span className={cn(collapsed && 'sr-only')}>{item.label}</span>
              </NavLink>
            )
          })}
        </nav>

        <div className="my-3 border-t border-line" />
        <Link
          to="/experiments/new"
          onClick={onNavigate}
          title={collapsed ? 'New experiment' : undefined}
          className={cn(itemClass, collapsed && 'justify-center px-0', 'text-fg-muted hover:bg-surface-hover hover:text-fg')}
        >
          <Plus className="size-4 shrink-0" aria-hidden />
          <span className={cn(collapsed && 'sr-only')}>New experiment</span>
        </Link>
      </div>

      {/* Footer: live status; collapsed shows just a dot plus the expand button. */}
      <div className="shrink-0 border-t border-line px-2 py-2">
        {collapsed ? (
          <div className="flex flex-col items-center gap-2 py-1">
            <span title={`Backend: ${backend.text}`}>
              <StatusDot tone={backend.tone} />
            </span>
            {onToggleCollapsed && (
              <button
                type="button"
                onClick={onToggleCollapsed}
                aria-label="Expand sidebar"
                className="flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
              >
                <PanelLeftOpen className="size-4" aria-hidden />
              </button>
            )}
          </div>
        ) : (
          <dl className="space-y-1 px-2.5 py-1 text-[12px]">
            <div className="flex items-center justify-between">
              <dt className="text-fg-muted">Backend</dt>
              <dd className="flex items-center gap-1.5">
                <StatusDot tone={backend.tone} />
                {backend.text}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-fg-muted">Database</dt>
              <dd className="flex items-center gap-1.5">
                <StatusDot tone={dbUp ? 'ok' : 'muted'} />
                {dbUp ? 'Up' : '—'}
              </dd>
            </div>
          </dl>
        )}
      </div>
    </div>
  )
}
