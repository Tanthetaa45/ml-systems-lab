/*
 * WHAT THIS FILE IS FOR
 * Checks the shared formatters: durations at each scale, relative times, metric names with tags.
 */
import { describe, expect, it } from 'vitest'

import { formatDuration, formatMetricName, formatRelative, shortId } from './format'

describe('format', () => {
  it('formats durations at every scale', () => {
    expect(formatDuration(null)).toBe('—')
    expect(formatDuration(850)).toBe('850 ms')
    expect(formatDuration(42_000)).toBe('42s')
    expect(formatDuration(102_000)).toBe('1m 42s')
    expect(formatDuration(3_900_000)).toBe('1h 5m')
  })

  it('formats relative times against a fixed "now"', () => {
    const now = new Date('2026-12-17T12:00:00Z')
    expect(formatRelative('2026-12-17T11:57:00Z', now)).toMatch(/3 minutes ago/)
    expect(formatRelative(null, now)).toBe('—')
  })

  it('names metrics with their tags and shortens ids', () => {
    expect(formatMetricName({ name: 'latency', tags: {} })).toBe('latency')
    expect(formatMetricName({ name: 'latency', tags: { batch: 8 } })).toBe('latency{batch=8}')
    expect(shortId('0123456789abcdef')).toBe('01234567')
  })
})
