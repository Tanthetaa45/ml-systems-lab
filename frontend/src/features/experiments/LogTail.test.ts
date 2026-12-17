/*
 * WHAT THIS FILE IS FOR
 * Checks the log buffer: appends in order, skips lines it already has (overlapping pages),
 * advances the afterSeq cursor, keeps the same object when nothing changed, counts and filters.
 */
import { describe, expect, it } from 'vitest'

import type { LogEntry, LogLevel } from '@/types/api'

import { LogTail } from './LogTail'

function line(seq: number, level: LogLevel = 'INFO', message = `line ${seq}`): LogEntry {
  return { seq, ts: '2026-12-17T10:00:00Z', level, logger: 'mlsl.test', message, fields: null }
}

describe('LogTail', () => {
  it('appends pages and moves the cursor', () => {
    const tail = LogTail.empty().append({ items: [line(1), line(2)], nextAfterSeq: 2 })
    expect(tail.size).toBe(2)
    expect(tail.cursor).toBe(2)
  })

  it('ignores lines it already holds', () => {
    const tail = LogTail.empty()
      .append({ items: [line(1), line(2)], nextAfterSeq: 2 })
      .append({ items: [line(2), line(3)], nextAfterSeq: 3 })
    expect(tail.entries.map((e) => e.seq)).toEqual([1, 2, 3])
  })

  it('returns the same object for an empty page, so React skips the re-render', () => {
    const tail = LogTail.empty().append({ items: [line(1)], nextAfterSeq: 1 })
    expect(tail.append({ items: [], nextAfterSeq: 1 })).toBe(tail)
  })

  it('counts by level and filters by level and text', () => {
    const tail = LogTail.empty().append({
      items: [line(1, 'INFO', 'starting'), line(2, 'WARNING', 'slow step'), line(3, 'ERROR', 'boom'), line(4, 'INFO', 'step done')],
      nextAfterSeq: 4,
    })
    expect(tail.countByLevel()).toEqual({ DEBUG: 0, INFO: 2, WARNING: 1, ERROR: 1 })
    expect(tail.filter('INFO', '').map((e) => e.seq)).toEqual([1, 4])
    expect(tail.filter(null, 'STEP').map((e) => e.seq)).toEqual([2, 4])
  })
})
