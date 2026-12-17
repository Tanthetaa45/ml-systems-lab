/*
 * WHAT THIS FILE IS FOR
 * The Logs tab: a terminal-style viewer over a LogTail. Level chips with counts (All · Info ·
 * Warning · Error · Debug), a text filter, and Follow/Pause. While following, new lines stream in
 * every 2 s and the view sticks to the bottom; scrolling up pauses auto-scroll so you can read.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentDetailPage (tab=logs) -> useLogTail(id, follow) -> GET /api/experiments/{id}/logs?afterSeq=
 *   -> LogTail.filter(level, search) -> rows below.
 *
 * ON THE FRONTEND
 *   "10:42:07  INFO   mlsl.dummy  step 3/10" lines; ERROR lines in red, WARNING in amber.
 */
import { Pause, Play, Search } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { buttonClasses } from '@/components/common/button'
import { inputClasses } from '@/components/ui/form'
import { describeError } from '@/services/http-client'
import type { LogLevel } from '@/types/api'
import { cn } from '@/utils/cn'
import { formatTime } from '@/utils/format'

import { LogTail } from './LogTail'
import { useLogTail } from './useLogTail'

const LEVEL_STYLE: Record<LogLevel, string> = {
  DEBUG: 'text-fg-muted',
  INFO: 'text-sky-600 dark:text-sky-400',
  WARNING: 'text-amber-600 dark:text-amber-400',
  ERROR: 'text-rose-600 dark:text-rose-400',
}

export function LogViewer({ experimentId, live }: { experimentId: string; live: boolean }) {
  const [paused, setPaused] = useState(false)
  const [level, setLevel] = useState<LogLevel | null>(null)
  const [search, setSearch] = useState('')
  const { tail, error } = useLogTail(experimentId, live && !paused)

  const counts = useMemo(() => tail.countByLevel(), [tail])
  const lines = useMemo(() => tail.filter(level, search), [tail, level, search])

  // Stick to the bottom while the user is already at the bottom.
  const scroller = useRef<HTMLDivElement>(null)
  const atBottom = useRef(true)
  useEffect(() => {
    const el = scroller.current
    if (el && atBottom.current) el.scrollTop = el.scrollHeight
  }, [lines])

  return (
    <div className="overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <div role="group" aria-label="Filter by level" className="flex items-center gap-1">
          <LevelChip active={level === null} onClick={() => setLevel(null)} label="All" count={tail.size} />
          {LogTail.LEVELS.map((l) => (
            <LevelChip key={l} active={level === l} onClick={() => setLevel(l)} label={l.charAt(0) + l.slice(1).toLowerCase()} count={counts[l]} />
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-56">
          <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter lines"
            aria-label="Filter log lines"
            className={cn(inputClasses, 'h-7 pl-7')}
          />
        </div>
        {live && (
          <button type="button" onClick={() => setPaused((p) => !p)} className={buttonClasses({ size: 'sm' })} aria-pressed={!paused}>
            {paused ? <Play className="size-3.5" aria-hidden /> : <Pause className="size-3.5" aria-hidden />}
            {paused ? 'Follow' : 'Pause'}
          </button>
        )}
      </div>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget
          atBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className="h-[28rem] overflow-auto bg-bg py-1 font-mono text-[12px] leading-5"
        role="log"
        aria-live={live && !paused ? 'polite' : 'off'}
      >
        {lines.length === 0 ? (
          <p className="px-3 py-2 text-fg-muted">{emptyMessage(tail.size, live)}</p>
        ) : (
          lines.map((entry) => (
            <div key={entry.seq} className="grid grid-cols-[auto_4.5rem_minmax(0,1fr)] gap-x-3 px-3 hover:bg-surface-hover sm:grid-cols-[auto_4.5rem_10rem_minmax(0,1fr)]">
              <span className="text-fg-muted tabular-nums">{formatTime(entry.ts)}</span>
              <span className={cn('font-medium', LEVEL_STYLE[entry.level])}>{entry.level}</span>
              <span className="hidden truncate text-fg-muted sm:block" title={entry.logger ?? undefined}>{entry.logger ?? ''}</span>
              <span className="break-words whitespace-pre-wrap">{entry.message}</span>
            </div>
          ))
        )}
      </div>

      {error && <p className="border-t border-line px-3 py-1.5 text-[12px] text-rose-600">{describeError(error)}</p>}
    </div>
  )
}

/** What to say when no line is visible: still waiting, nothing logged, or filtered out. */
function emptyMessage(total: number, live: boolean): string {
  if (total > 0) return 'No lines match.'
  return live ? 'Waiting for output…' : 'No log lines.'
}

function LevelChip({ active, onClick, label, count }: { active: boolean; onClick: () => void; label: string; count: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-[12px] transition-colors',
        active ? 'bg-surface-hover font-medium text-fg' : 'text-fg-muted hover:text-fg',
      )}
    >
      {label}
      <span className="tabular-nums text-fg-muted">{count}</span>
    </button>
  )
}
