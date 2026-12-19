/*
 * WHAT THIS FILE IS FOR
 * The Metrics tab: headline summary numbers as tiles, the full summary as a sortable table, and
 * every time series as a small area chart. Evidence discipline: every value carries its evidence
 * class (measured on CPU, simulated, analytical, paper-reported, ...). Tiles and charts are grouped
 * by evidence class so measured and simulated numbers are never drawn together, and PAPER_REPORTED
 * values are never plotted as if we produced them: they only appear in the summary, labelled.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   GET /api/experiments/{id}/metrics (TelemetryController -> MetricService) -> this tab.
 *   Polls every 3 s while the experiment is QUEUED/RUNNING so charts grow live.
 *
 * ON THE FRONTEND
 *   Tiles (value + unit, coloured by evidence), a summary table, and per-evidence-class panels of
 *   area charts. Skeletons with the same geometry while loading.
 */
import { useQuery } from '@tanstack/react-query'
import { Activity, LineChart as LineChartIcon, ServerCrash } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { AnimatedNumber } from '@/components/common/AnimatedNumber'
import { EmptyState } from '@/components/common/EmptyState'
import { EvidenceBadge } from '@/components/common/EvidenceBadge'
import { type Column, DataTable } from '@/components/ui/DataTable'
import { Panel } from '@/components/ui/Panel'
import { ChartSkeleton, StatTileSkeleton, TableSkeleton } from '@/components/ui/Skeleton'
import { experimentMetricsQueryOptions } from '@/services/api/experiments'
import { describeError } from '@/services/http-client'
import type { EvidenceClass, MetricSeries, MetricSummary } from '@/types/api'
import { EVIDENCE } from '@/utils/evidence'
import { formatMetricName as metricLabel, formatNumber } from '@/utils/format'
import { prefersReducedMotion, stagger } from '@/utils/motion'

const SUMMARY_COLUMNS: Column<MetricSummary>[] = [
  { key: 'name', header: 'Metric', render: (m) => <span className="font-mono text-[12px]">{metricLabel(m)}</span>, sortValue: (m) => metricLabel(m) },
  { key: 'value', header: 'Value', align: 'right', render: (m) => <span className="metric">{formatNumber(m.value)}</span>, sortValue: (m) => m.value },
  { key: 'unit', header: 'Unit', render: (m) => <span className="font-mono text-[12px] text-fg-muted">{m.unit}</span> },
  { key: 'evidence', header: 'Evidence', render: (m) => <EvidenceBadge evidence={m.evidenceClass} />, sortValue: (m) => m.evidenceClass },
]

const TILE_LIMIT = 8 // more than this reads better as the table alone

/** Plot-able series grouped by evidence class (PAPER_REPORTED excluded on purpose). */
function groupSeries(series: MetricSeries[]): [EvidenceClass, MetricSeries[]][] {
  const groups = new Map<EvidenceClass, MetricSeries[]>()
  for (const s of series) {
    if (s.evidenceClass === 'PAPER_REPORTED' || s.points.length === 0) continue
    groups.set(s.evidenceClass, [...(groups.get(s.evidenceClass) ?? []), s])
  }
  return [...groups.entries()]
}

function MetricTile({ metric, index }: { metric: MetricSummary; index: number }) {
  const { stroke } = EVIDENCE[metric.evidenceClass]
  return (
    <div className="stagger relative overflow-hidden rounded-lg border border-line bg-surface p-3.5 shadow-panel" style={stagger(index)}>
      {/* evidence colour as a thin top rule: the class is visible before the badge is read */}
      <span aria-hidden className="absolute inset-x-0 top-0 h-0.5" style={{ background: stroke }} />
      <p className="truncate font-mono text-[11px] text-fg-muted" title={metricLabel(metric)}>{metricLabel(metric)}</p>
      <p className="metric mt-2 text-[22px] leading-none font-semibold">
        <AnimatedNumber value={metric.value} format={(v) => formatNumber(v)} />
        <span className="ml-1 text-[12px] font-normal text-fg-muted">{metric.unit}</span>
      </p>
      <div className="mt-2.5"><EvidenceBadge evidence={metric.evidenceClass} /></div>
    </div>
  )
}

function SeriesChart({ series, index, live }: { series: MetricSeries; index: number; live: boolean }) {
  const stroke = EVIDENCE[series.evidenceClass].stroke
  const id = `grad-${index}-${series.evidenceClass}`
  const last = series.points[series.points.length - 1]
  return (
    <figure className="stagger rounded-md border border-line bg-surface p-3 transition-colors hover:border-line-strong" style={stagger(index)}>
      <figcaption className="mb-2 flex items-baseline justify-between gap-2 text-[12px]">
        <span className="truncate font-mono">{metricLabel(series)}</span>
        {last && (
          <span className="metric shrink-0 text-fg-muted">
            <span className="text-fg">{formatNumber(last.value)}</span> {series.unit} · step {last.step}
          </span>
        )}
      </figcaption>
      <div className="h-40">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={series.points} margin={{ top: 4, right: 4, bottom: 0, left: -12 }}>
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={stroke} stopOpacity={0.25} />
                <stop offset="100%" stopColor={stroke} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="var(--line)" vertical={false} />
            <XAxis dataKey="step" tick={{ fontSize: 11, fill: 'var(--fg-muted)', fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={{ stroke: 'var(--line)' }} />
            <YAxis tick={{ fontSize: 11, fill: 'var(--fg-muted)', fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={false} width={48} />
            <Tooltip
              cursor={{ stroke: 'var(--line-strong)' }}
              contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 6, fontSize: 12, boxShadow: 'var(--shadow-pop)' }}
              labelFormatter={(step) => `step ${String(step)}`}
              formatter={(value) => [formatNumber(Number(value), series.unit), series.name]}
            />
            {/* live charts refetch every 3 s; re-animating each refresh would replay the draw, so live charts don't animate */}
            <Area type="monotone" dataKey="value" stroke={stroke} strokeWidth={1.75} fill={`url(#${id})`} dot={false} isAnimationActive={!live && !prefersReducedMotion()} animationDuration={500} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </figure>
  )
}

/** Same geometry as the loaded tab: tile row, then a panel of two charts. */
function MetricsSkeleton() {
  return (
    <div className="grid gap-4" role="status" aria-label="Loading metrics">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <StatTileSkeleton key={i} />)}
      </div>
      <Panel title="Summary" padded={false}>
        <TableSkeleton columns={[{ width: 'w-40' }, { width: 'w-14', align: 'right' }, { width: 'w-10' }, { width: 'w-24' }]} rows={3} />
      </Panel>
      <Panel title="Series">
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-line p-3"><ChartSkeleton /></div>
          <div className="rounded-md border border-line p-3"><ChartSkeleton /></div>
        </div>
      </Panel>
    </div>
  )
}

export function MetricsTab({ experimentId, live }: { experimentId: string; live: boolean }) {
  const { data, error, isPending } = useQuery(experimentMetricsQueryOptions(experimentId, live))

  if (isPending) return <MetricsSkeleton />
  if (error) {
    return (
      <EmptyState icon={ServerCrash} tone="danger" title="Couldn’t load metrics" description={describeError(error)} context={`GET /api/experiments/${experimentId}/metrics`} />
    )
  }
  if (data.summary.length === 0 && data.series.length === 0) {
    return (
      <EmptyState
        icon={live ? Activity : LineChartIcon}
        title={live ? 'Waiting for the first metric' : 'No metrics recorded'}
        description={
          live
            ? 'The worker reports metrics as the run progresses; this tab refreshes every 3 seconds and charts appear as soon as the first point lands.'
            : 'This run finished without reporting any metrics. Check the Logs tab for what the module did.'
        }
        context="summary: 0 · series: 0"
      />
    )
  }

  const groups = groupSeries(data.series)
  const tiles = data.summary.length <= TILE_LIMIT ? data.summary : []
  let chartIndex = 0
  return (
    <div className="grid gap-4">
      {tiles.length > 0 && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tiles.map((m, i) => <MetricTile key={metricLabel(m)} metric={m} index={i} />)}
        </div>
      )}
      {data.summary.length > 0 && (
        <Panel title="Summary" description={`${data.summary.length} scalar metrics`} padded={false}>
          <DataTable caption="Summary metrics" columns={SUMMARY_COLUMNS} rows={data.summary} rowKey={metricLabel} />
        </Panel>
      )}
      {groups.map(([evidence, series]) => (
        <Panel
          key={evidence}
          title={<span className="flex items-center gap-2">{EVIDENCE[evidence].label}<span className="metric text-[11px] font-normal text-fg-muted">{series.length} series</span></span>}
          description={EVIDENCE[evidence].description}
          actions={<EvidenceBadge evidence={evidence} />}
        >
          <div className="grid gap-3 md:grid-cols-2">
            {series.map((s) => <SeriesChart key={metricLabel(s)} series={s} index={chartIndex++} live={live} />)}
          </div>
        </Panel>
      ))}
    </div>
  )
}
