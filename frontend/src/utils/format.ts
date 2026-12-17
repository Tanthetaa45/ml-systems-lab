/*
 * WHAT THIS FILE IS FOR
 * Small, pure formatting helpers shared by every page, so a duration or a timestamp looks the same
 * everywhere ("1m 42s", "3 min ago", "12,480", "4.21 ms").
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   API value (ms, ISO string, number) -> formatX(...) -> text in a table cell or header.
 *
 * ON THE FRONTEND
 *   Duration and "created" columns of the experiments table, metric values, log timestamps.
 */

const NUMBER = new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 })
const DATE_TIME = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const TIME = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const RELATIVE = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })

/** 1234.5678 -> "1,234.568"; unit appended with a thin space when given. */
export function formatNumber(value: number, unit?: string): string {
  const text = NUMBER.format(value)
  return unit ? `${text} ${unit}` : text
}

/** 102_000 ms -> "1m 42s"; under a second -> "850 ms"; null -> "—". */
export function formatDuration(ms: number | null): string {
  if (ms === null) return '—'
  if (ms < 1000) return `${Math.round(ms)} ms`
  const totalSeconds = Math.round(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${seconds}s`
  return `${seconds}s`
}

/** ISO string -> "17 Dec 2026, 10:42". */
export function formatDateTime(iso: string | null): string {
  return iso ? DATE_TIME.format(new Date(iso)) : '—'
}

/** ISO string -> "10:42:07" (24h), for log lines. */
export function formatTime(iso: string): string {
  return TIME.format(new Date(iso))
}

/** ISO string -> "3 minutes ago" / "yesterday", relative to `now`. */
export function formatRelative(iso: string | null, now: Date = new Date()): string {
  if (!iso) return '—'
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000)
  const abs = Math.abs(seconds)
  if (abs < 60) return RELATIVE.format(seconds, 'second')
  if (abs < 3600) return RELATIVE.format(Math.round(seconds / 60), 'minute')
  if (abs < 86_400) return RELATIVE.format(Math.round(seconds / 3600), 'hour')
  return RELATIVE.format(Math.round(seconds / 86_400), 'day')
}

/** "3f2c9a...e1" style shortening for ids and hashes. */
export function shortId(value: string, length = 8): string {
  return value.length <= length ? value : value.slice(0, length)
}

/** "name{k=v,...}": a metric's display name, so series with the same name but different tags stay apart. */
export function formatMetricName(metric: { name: string; tags: Record<string, unknown> }): string {
  const tags = Object.entries(metric.tags)
  return tags.length ? `${metric.name}{${tags.map(([k, v]) => `${k}=${String(v)}`).join(',')}}` : metric.name
}
