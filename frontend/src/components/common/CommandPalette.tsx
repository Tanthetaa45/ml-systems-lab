/*
 * WHAT THIS FILE IS FOR
 * The ⌘K / Ctrl+K command palette: a search box over every page, every paper (live from the API)
 * and the theme options. Arrow keys move, Enter runs, Escape closes. It is only mounted while open,
 * so its search text resets every time.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   AppShell listens for ⌘K / the search button -> mounts this -> a command runs navigate(...) or
 *   setPreference(...) -> onClose() unmounts it.
 *
 * ON THE FRONTEND
 *   A centred glass dialog over a blurred page.
 */
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, CornerDownLeft, FileText, Monitor, Moon, Plus, Search, Sun, type LucideIcon } from 'lucide-react'
import { type KeyboardEvent, useEffect, useId, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { NAV_ITEMS } from '@/components/layout/nav'
import { papersQueryOptions } from '@/services/api/papers'
import { type ThemePreference, useTheme } from '@/theme/theme'
import { cn } from '@/utils/cn'

import { Kbd } from './Kbd'

interface Command {
  id: string
  group: 'Pages' | 'Papers' | 'Theme'
  label: string
  hint?: string
  icon: LucideIcon
  keywords: string
  run: () => void
}

const THEMES: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: 'light', label: 'Light theme', icon: Sun },
  { value: 'dark', label: 'Dark theme', icon: Moon },
  { value: 'system', label: 'System theme', icon: Monitor },
]

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { setPreference } = useTheme()
  const { data: papers } = useQuery(papersQueryOptions())
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()

  const commands = useMemo<Command[]>(() => {
    const pages: Command[] = NAV_ITEMS.map((item) => ({
      id: `page:${item.to}`,
      group: 'Pages',
      label: item.label,
      hint: item.description,
      icon: item.icon,
      keywords: `${item.label} ${item.description}`,
      run: () => navigate(item.to),
    }))
    pages.push({
      id: 'page:/experiments/new',
      group: 'Pages',
      label: 'New experiment',
      hint: 'Configure and queue a run',
      icon: Plus,
      keywords: 'new create run experiment',
      run: () => navigate('/experiments/new'),
    })
    const paperCommands: Command[] = (papers ?? []).map((paper) => ({
      id: `paper:${paper.slug}`,
      group: 'Papers',
      label: paper.shortName,
      hint: `${paper.venue} ${paper.year}`,
      icon: FileText,
      keywords: `${paper.shortName} ${paper.title} ${paper.venue}`,
      run: () => navigate(`/papers/${paper.slug}`),
    }))
    const themeCommands: Command[] = THEMES.map((theme) => ({
      id: `theme:${theme.value}`,
      group: 'Theme',
      label: theme.label,
      icon: theme.icon,
      keywords: `theme appearance ${theme.label}`,
      run: () => setPreference(theme.value, { x: innerWidth / 2, y: innerHeight / 3 }),
    }))
    return [...pages, ...paperCommands, ...themeCommands]
  }, [navigate, papers, setPreference])

  const needle = query.trim().toLowerCase()
  const results = needle ? commands.filter((command) => command.keywords.toLowerCase().includes(needle)) : commands
  const activeIndex = Math.min(active, Math.max(0, results.length - 1))
  const activeCommand = results[activeIndex]

  // Lock page scroll behind the dialog.
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  // Keep the highlighted row visible while arrowing through a long list.
  useEffect(() => {
    if (activeCommand) document.getElementById(`${listId}-${activeCommand.id}`)?.scrollIntoView({ block: 'nearest' })
  }, [activeCommand, listId])

  const runCommand = (command: Command) => {
    onClose()
    command.run()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActive(results.length === 0 ? 0 : (activeIndex + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActive(results.length === 0 ? 0 : (activeIndex - 1 + results.length) % results.length)
    } else if (event.key === 'Enter' && activeCommand) {
      event.preventDefault()
      runCommand(activeCommand)
    } else if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-[80] flex items-start justify-center p-4 pt-[12vh]">
      <div
        aria-hidden
        onClick={onClose}
        className="animate-in fade-in-0 absolute inset-0 bg-zinc-950/30 backdrop-blur-sm duration-200 dark:bg-black/50"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="glass-strong animate-in fade-in-0 zoom-in-95 slide-in-from-top-2 relative w-full max-w-xl overflow-hidden rounded-2xl duration-200"
      >
        <div className="flex items-center gap-3 border-b border-zinc-900/5 px-4 dark:border-white/5">
          <Search className="size-4 text-zinc-400" aria-hidden />
          <input
            autoFocus
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setActive(0)
            }}
            onKeyDown={onKeyDown}
            placeholder="Search pages, papers, actions…"
            aria-label="Search commands"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={activeCommand ? `${listId}-${activeCommand.id}` : undefined}
            className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-zinc-400"
          />
          <Kbd>esc</Kbd>
        </div>

        <div id={listId} role="listbox" aria-label="Commands" className="max-h-[50vh] overflow-y-auto p-2">
          {results.length === 0 && (
            <p className="px-3 py-10 text-center text-sm text-zinc-500">No results for “{query}”</p>
          )}
          {results.map((command, index) => {
            // A group heading above the first command of each group.
            const showHeading = index === 0 || results[index - 1]?.group !== command.group
            const Icon = command.icon
            const isActive = index === activeIndex
            return (
              <div key={command.id}>
                {showHeading && (
                  <div className="px-3 pt-3 pb-1.5 text-[11px] font-semibold tracking-wider text-zinc-500 uppercase">
                    {command.group}
                  </div>
                )}
                <div
                  id={`${listId}-${command.id}`}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => runCommand(command)}
                  onMouseMove={() => setActive(index)}
                  className={cn(
                    'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                    isActive ? 'bg-violet-500/10 text-zinc-950 dark:text-white' : 'text-zinc-700 dark:text-zinc-300',
                  )}
                >
                  <span
                    className={cn(
                      'flex size-8 items-center justify-center rounded-lg ring-1 transition-colors',
                      isActive
                        ? 'bg-violet-500/15 text-violet-600 ring-violet-500/30 dark:text-violet-300'
                        : 'bg-zinc-900/[0.03] text-zinc-500 ring-zinc-900/5 dark:bg-white/[0.03] dark:ring-white/5',
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="flex-1">
                    <span className="font-medium">{command.label}</span>
                    {command.hint && <span className="ml-2 text-xs text-zinc-500">{command.hint}</span>}
                  </span>
                  {isActive && <ArrowRight className="size-4 text-violet-500" aria-hidden />}
                </div>
              </div>
            )
          })}
        </div>

        <div className="flex items-center gap-4 border-t border-zinc-900/5 px-4 py-2.5 text-[11px] text-zinc-500 dark:border-white/5">
          <span className="flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> navigate
          </span>
          <span className="flex items-center gap-1.5">
            <Kbd>
              <CornerDownLeft className="size-3" aria-hidden />
            </Kbd>
            open
          </span>
        </div>
      </div>
    </div>
  )
}
