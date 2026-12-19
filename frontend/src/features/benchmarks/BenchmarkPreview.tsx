/*
 * WHAT THIS FILE IS FOR
 * The Benchmarks tab of a paper page: baseline vs the paper's technique across the study's x-axis,
 * a metric switcher, ablation switches (turn each component of the technique off to see what it
 * contributes), headline tiles and an ablation-impact table. Until the paper's milestone produces
 * real runs, every number here is SAMPLE data from SampleBenchmark and is labelled as such.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperDetailPage (tab=benchmarks) -> PaperProfile.of(slug).study -> new SampleBenchmark ->
 *   chart + tiles + table. No backend call.
 *
 * ON THE FRONTEND
 *   A hatched "Sample data" notice, three tiles (baseline, optimized, Δ with speedup), a two-line
 *   chart (slate dashed baseline, blue optimized with a soft area), switches and an impact table.
 */
import { Gauge, Layers, SlidersHorizontal } from 'lucide-react'
import { type ReactNode, useMemo, useState } from 'react'
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

import { AnimatedNumber } from '@/components/common/AnimatedNumber'
import { DeltaBadge } from '@/components/common/DeltaBadge'
import { SampleBadge, SampleNotice } from '@/components/common/SampleData'
import { Panel } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { Switch } from '@/components/ui/Switch'
import { MetricDelta, MetricDirection } from '@/features/metrics/MetricDelta'
import type { Study, StudyMetric } from '@/features/papers/PaperProfile'
import { cn } from '@/utils/cn'
import { prefersReducedMotion, stagger } from '@/utils/motion'

import { type SamplePoint, SampleBenchmark } from './SampleBenchmark'

const compact = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1, notation: 'compact' })
const precise = (v: number) => (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : v.toFixed(Math.abs(v) >= 10 ? 1 : 2))

function directionOf(metric: StudyMetric): MetricDirection {
  return metric.direction === 'lower' ? MetricDirection.LOWER : MetricDirection.HIGHER
}

interface TooltipEntry {
  payload?: SamplePoint
}

/** Tooltip card: both values at this x and the judged change between them. */
function PointTooltip({ active, payload, metric, xUnit }: { active?: boolean; payload?: TooltipEntry[]; metric: StudyMetric; xUnit: string }) {
  const point = payload?.[0]?.payload
  if (!active || !point) return null
  const delta = MetricDelta.withDirection(directionOf(metric), point.baseline, point.optimized)
  return (
    <div className="min-w-44 rounded-md border border-line bg-surface p-2.5 text-[12px] shadow-pop">
      <p className="metric mb-1.5 text-fg-muted">
        {point.x} {xUnit}
      </p>
      <p className="flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-fg-muted"><span className="h-0.5 w-3 bg-baseline" />Baseline</span>
        <span className="metric">{precise(point.baseline)} {metric.unit}</span>
      </p>
      <p className="mt-1 flex items-center justify-between gap-4">
        <span className="flex items-center gap-1.5 text-fg-muted"><span className="h-0.5 w-3 bg-optimized" />Optimized</span>
        <span className="metric font-medium">{precise(point.optimized)} {metric.unit}</span>
      </p>
      <div className="mt-2 flex items-center justify-between border-t border-line pt-1.5">
        <span className="font-mono text-[10px] text-warn uppercase">sample</span>
        <DeltaBadge delta={delta} />
      </div>
    </div>
  )
}

function HeadlineTile({ label, value, unit, tone, index, children }: { label: string; value: number; unit: string; tone: 'baseline' | 'optimized' | 'delta'; index: number; children?: ReactNode }) {
  return (
    <div className="stagger relative rounded-lg border border-line bg-surface p-3.5 shadow-panel" style={stagger(index)}>
      <p className="flex items-center gap-1.5 text-[12px] font-medium text-fg-muted">
        {tone !== 'delta' && <span className={cn('h-0.5 w-3 rounded-full', tone === 'baseline' ? 'bg-baseline' : 'bg-optimized')} />}
        {label}
      </p>
      <p className={cn('metric mt-2 text-[22px] leading-none font-semibold', tone === 'optimized' ? 'text-optimized' : 'text-fg')}>
        <AnimatedNumber value={value} format={precise} />
        <span className="ml-1 text-[12px] font-normal text-fg-muted">{unit}</span>
      </p>
      {children && <div className="mt-2">{children}</div>}
    </div>
  )
}

export function BenchmarkPreview({ slug, study, milestoneLabel }: { slug: string; study: Study; milestoneLabel: string }) {
  const bench = useMemo(() => new SampleBenchmark(slug, study), [slug, study])
  const [metricKey, setMetricKey] = useState(study.metrics[0]?.key ?? '')
  const [enabled, setEnabled] = useState<ReadonlySet<string>>(() => new Set(study.ablations.map((a) => a.key)))
  const animate = !prefersReducedMotion()

  const metric = bench.metric(metricKey)
  const points = bench.points(metricKey, enabled)
  const { point: last, delta } = bench.headline(metricKey, enabled)
  const impact = bench.ablationImpact(metricKey, enabled)
  const coverage = Math.round(bench.coverage(enabled) * 100)

  const toggle = (key: string, on: boolean) =>
    setEnabled((prev) => {
      const next = new Set(prev)
      if (on) next.add(key)
      else next.delete(key)
      return next
    })

  return (
    <div className="grid gap-4">
      <SampleNotice>
        Generated in your browser from this paper’s study design, so the benchmark view can be built and reviewed
        before {milestoneLabel} produces runs. Real results will come from experiments of this paper’s modules, each
        tagged with its evidence class, and will replace this view.
      </SampleNotice>

      <div className="grid gap-4 xl:grid-cols-[1fr_19rem]">
        <div className="grid min-w-0 gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <HeadlineTile index={0} label={`Baseline @ ${last.x} ${study.x.unit}`} value={last.baseline} unit={metric.unit} tone="baseline" />
            <HeadlineTile index={1} label={`Optimized @ ${last.x} ${study.x.unit}`} value={last.optimized} unit={metric.unit} tone="optimized" />
            <div className="stagger rounded-lg border border-line bg-surface p-3.5 shadow-panel" style={stagger(2)}>
              <p className="text-[12px] font-medium text-fg-muted">Change vs baseline</p>
              <div className="mt-2 flex items-center gap-2">
                <DeltaBadge delta={delta} showSpeedup className="h-7 px-2 text-[13px]" />
              </div>
              <p className="mt-2 text-[12px] text-fg-muted">{metric.direction === 'lower' ? 'Lower is better' : 'Higher is better'}</p>
            </div>
          </div>

          <Panel
            title={
              <span className="flex items-center gap-2">
                {metric.label} <span className="font-normal text-fg-muted">vs {study.x.label.toLowerCase()}</span>
              </span>
            }
            description={metric.question}
            actions={<SampleBadge />}
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <SegmentedControl
                label="Metric"
                value={metricKey}
                onChange={setMetricKey}
                options={study.metrics.map((m) => ({ value: m.key, label: m.label }))}
              />
              <div className="flex items-center gap-3 text-[12px] text-fg-muted">
                <span className="flex items-center gap-1.5"><span className="h-0 w-4 border-t-2 border-dashed border-baseline" />{study.baseline}</span>
                <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded bg-optimized" />{study.optimized}</span>
              </div>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={points} margin={{ top: 8, right: 8, bottom: 4, left: -4 }}>
                  <defs>
                    <linearGradient id={`opt-${slug}`} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor="var(--optimized)" stopOpacity={0.22} />
                      <stop offset="100%" stopColor="var(--optimized)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis
                    dataKey="x"
                    tick={{ fontSize: 11, fill: 'var(--fg-muted)', fontFamily: 'var(--font-mono)' }}
                    tickLine={false}
                    axisLine={{ stroke: 'var(--line)' }}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: 'var(--fg-muted)', fontFamily: 'var(--font-mono)' }}
                    tickLine={false}
                    axisLine={false}
                    width={52}
                    tickFormatter={(v: number) => compact.format(v)}
                  />
                  <Tooltip cursor={{ stroke: 'var(--line-strong)' }} content={<PointTooltip metric={metric} xUnit={study.x.unit} />} />
                  <Area type="monotone" dataKey="optimized" stroke="none" fill={`url(#opt-${slug})`} isAnimationActive={animate} animationDuration={450} />
                  <Line type="monotone" dataKey="baseline" stroke="var(--baseline)" strokeWidth={1.75} strokeDasharray="5 4" dot={{ r: 2.5, fill: 'var(--surface)', strokeWidth: 1.5 }} isAnimationActive={animate} animationDuration={450} />
                  <Line type="monotone" dataKey="optimized" stroke="var(--optimized)" strokeWidth={2} dot={{ r: 2.5, fill: 'var(--surface)', strokeWidth: 1.5 }} activeDot={{ r: 4 }} isAnimationActive={animate} animationDuration={450} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <p className="mt-2 text-right font-mono text-[11px] text-fg-muted">x: {study.x.label} ({study.x.unit})</p>
          </Panel>
        </div>

        <div className="grid content-start gap-4">
          <Panel
            title={<span className="flex items-center gap-1.5"><SlidersHorizontal className="size-3.5 text-fg-muted" aria-hidden />Ablations</span>}
            description="Switch components of the technique off"
          >
            <ul className="grid gap-3">
              {study.ablations.map((a) => (
                <li key={a.key} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[13px] font-medium">{a.label}</p>
                    <p className="text-[12px] leading-snug text-fg-muted">{a.description}</p>
                  </div>
                  <Switch label={a.label} checked={enabled.has(a.key)} onChange={(on) => toggle(a.key, on)} />
                </li>
              ))}
            </ul>
            <div className="mt-4 border-t border-line pt-3">
              <div className="flex items-center justify-between text-[12px] text-fg-muted">
                <span className="flex items-center gap-1.5"><Layers className="size-3.5" aria-hidden />Technique enabled</span>
                <span className="metric text-fg">{coverage}%</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-hover">
                <div className="h-full origin-left rounded-full bg-optimized transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ transform: `scaleX(${coverage / 100})` }} />
              </div>
            </div>
          </Panel>

          <Panel
            title={<span className="flex items-center gap-1.5"><Gauge className="size-3.5 text-fg-muted" aria-hidden />Component impact</span>}
            description={`${metric.label} vs baseline with one component removed`}
            padded={false}
            actions={<SampleBadge />}
          >
            {impact.length === 0 ? (
              <p className="px-4 py-3 text-[12px] text-fg-muted">All components are off: the optimized run equals the baseline.</p>
            ) : (
              <ul className="divide-y divide-line">
                {impact.map((row) => (
                  <li key={row.key} className="flex items-center justify-between gap-3 px-4 py-2 text-[12px]">
                    <span className="min-w-0 truncate text-fg-muted">without <span className="text-fg">{row.label}</span></span>
                    <DeltaBadge delta={row.without} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  )
}
