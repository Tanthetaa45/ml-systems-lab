/*
 * WHAT THIS FILE IS FOR
 * An immutable buffer of an experiment's log lines plus the cursor for "what to ask for next".
 * The backend pages logs by sequence number (GET .../logs?afterSeq=N returns lines with seq > N
 * and nextAfterSeq); LogTail hides that protocol: append(page) returns a NEW LogTail with the
 * lines added (duplicates ignored), so React sees a new object and re-renders.
 * It also caps memory (keeps the last MAX_LINES) and counts lines per level for the filter chips.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   useLogTail (polling hook) -> experimentApi.logs(id, tail.cursor) -> tail.append(page) -> LogViewer
 *
 * ON THE FRONTEND
 *   The Logs tab of an experiment: lines stream in while it runs; "Info 27 · Warn 3 · Error 1".
 */
import type { LogEntry, LogLevel, LogPage } from '@/types/api'

export class LogTail {
  static readonly MAX_LINES = 5_000
  static readonly LEVELS: readonly LogLevel[] = ['DEBUG', 'INFO', 'WARNING', 'ERROR']

  private constructor(
    readonly entries: readonly LogEntry[],
    readonly cursor: number, // afterSeq for the next request (0 = from the beginning)
  ) {}

  static empty(): LogTail {
    return new LogTail([], 0)
  }

  /** A new tail with the page's lines appended in seq order; lines already held are skipped. */
  append(page: LogPage): LogTail {
    const lastSeq = this.entries.at(-1)?.seq ?? 0
    const fresh = page.items.filter((entry) => entry.seq > lastSeq)
    if (fresh.length === 0 && page.nextAfterSeq === this.cursor) return this // nothing changed: same object, no re-render
    const merged = [...this.entries, ...fresh]
    const capped = merged.length > LogTail.MAX_LINES ? merged.slice(-LogTail.MAX_LINES) : merged
    return new LogTail(capped, Math.max(this.cursor, page.nextAfterSeq))
  }

  get size(): number {
    return this.entries.length
  }

  /** Number of lines at each level, for the filter chips. */
  countByLevel(): Record<LogLevel, number> {
    const counts: Record<LogLevel, number> = { DEBUG: 0, INFO: 0, WARNING: 0, ERROR: 0 }
    for (const entry of this.entries) counts[entry.level] += 1
    return counts
  }

  /** Lines matching a level (null = all) and a case-insensitive text search over logger + message. */
  filter(level: LogLevel | null, search: string): LogEntry[] {
    const needle = search.trim().toLowerCase()
    return this.entries.filter(
      (entry) =>
        (level === null || entry.level === level) &&
        (!needle || `${entry.logger ?? ''} ${entry.message}`.toLowerCase().includes(needle)),
    )
  }
}
