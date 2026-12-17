/*
 * WHAT THIS FILE IS FOR
 * The Metrics tab: summary numbers in a table and every time series as a small line chart.
 * Evidence discipline: every value carries its evidence class (measured on CPU, simulated,
 * analytical, paper-reported, ...). Charts are grouped by evidence class so measured and
 * simulated numbers are never drawn on the same axes, and PAPER_REPORTED values are never
 * plotted as if we produced them: they only appear in the summary table, labelled.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/experiments/{id}/metrics (TelemetryController -> MetricService) -> this tab.
 *   Polls every 3 s while the experiment is QUEUED/RUNNING so charts grow live.
 *
 * ON THE FRONTEND
 *   "Summary" table (name, value, unit, evidence badge) and a grid of line charts per series.
 */
import { useQuery } from '@tanstack/react-query'
import { LineChart as LineChartIcon } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { Panel } from '@/components/ui/Panel'
import { experimentMetricsQueryOptions } from '@/services/api/experiments'
import { describeError } from '@/services/http-client'
import type { EvidenceClass, MetricSeries, MetricSummary } from '@/types/api'
import { EVIDENCE } from '@/utils/evidence'
import { formatMetricName as metricLabel, formatNumber } from '@/utils/format'

const SUMMARY_COLUMNS: Column<MetricSummary>[] = [
  { key: 'name', header: 'Metric', render: (m) => <span className="font-mono text-[12px]">{metricLabel(m)}</span>, sortValue: (m) => metricLabel(m) },
  { key: 'value', header: 'Value', align: 'right', render: (m) => formatNumber(m.value), sortValue: (m) => m.value },
  { key: 'unit', header: 'Unit', render: (m) => <span className="text-fg-muted">{m.unit}</span> },
  { key: 'evidence', header: 'Evidence', render: (m) => <EvidenceBadge evidence={m.evidenceClass} />, sortValue: (m) => m.evidenceClass },
]

/** Plot-able series grouped by evidence class (PAPER_REPORTED excluded on purpose). */
function groupSeries(series: MetricSeries[]): [EvidenceClass, MetricSeries[]][] {
  const groups = new Map<EvidenceClass, MetricSeries[]>()
  for (const s of series) {
    if (s.evidenceClass === 'PAPER_REPORTED' || s.points.length === 0) continue
    groups.set(s.evidenceClass, [...(groups.get(s.evidenceClass) ?? []), s])
  }
  return [...groups.entries()]
}

function SeriesChart({ series }: { series: MetricSeries }) {
  const stroke = EVIDENCE[series.evidenceClass].stroke
  return (
    <figure className="rounded-md border border-line p-3">
      <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-[12px]">
        <span className="truncate font-mono">{metricLabel(series)}</span>
        <span className="shrink-0 text-fg-muted">{series.unit}</span>
      </figcaption>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={series.points} margin={{ top: 4, right: 4, bottom: 0, left: -12 }}>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="step" tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={{ stroke: 'var(--line)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--fg-muted)' }} tickLine={false} axisLine={false} width={48} />
            <Tooltip
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 6, fontSize: 12 }}
              labelFormatter={(step) => `step ${String(step)}`}
              formatter={(value) => [formatNumber(Number(value), series.unit), series.name]}
            />
            <Line type="monotone" dataKey="value" stroke={stroke} strokeWidth={1.5} dot={false} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

export function MetricsTab({ experimentId, live }: { experimentId: string; live: boolean }) {
  const { data, error, isPending } = useQuery(experimentMetricsQueryOptions(experimentId, live))

  if (isPending) return <p className="text-[13px] text-fg-muted">Loading metrics…</p>
  if (error) return <p className="text-[13px] text-rose-600">{describeError(error)}</p>
  if (data.summary.length === 0 && data.series.length === 0) {
    return (
      <EmptyState
        icon={LineChartIcon}
        title="No metrics yet"
        description={live ? 'Metrics appear here as the worker reports them.' : 'This run recorded no metrics.'}
      />
    )
  }

  const groups = groupSeries(data.series)
  return (
    <div className="grid gap-4">
      {data.summary.length > 0 && (
        <Panel title="Summary" padded={false}>
          <DataTable caption="Summary metrics" columns={SUMMARY_COLUMNS} rows={data.summary} rowKey={metricLabel} />
        </Panel>
      )}
      {groups.map(([evidence, series]) => (
        <Panel key={evidence} title={EVIDENCE[evidence].label} description={EVIDENCE[evidence].description}>
          <div className="grid gap-3 md:grid-cols-2">
            {series.map((s) => (
              <SeriesChart key={metricLabel(s)} series={s} />
            ))}
          </div>
        </Panel>
      ))}
    </div>
  )
}
