/*
 * WHAT THIS FILE IS FOR
 * Generates SAMPLE benchmark numbers for a paper's study (PaperProfile.study) so the Benchmarks
 * view can be designed and used before any real run exists. Deterministic: the same study, metric
 * and ablations always give the same values (seeded PRNG), so nothing flickers between renders.
 *
 * THIS IS NOT DATA. Every value it returns is illustrative, produced in the browser from a curve
 * shape in PaperProfile; it is never sent to the backend, never tagged with an evidence class, and
 * every view that shows it carries <SampleBadge /> / <SampleNotice />. Real numbers come from
 * experiments' metrics (MetricsTab) once the module's benchmark runs.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   BenchmarkPreview -> new SampleBenchmark(slug, study) -> .points(metric, enabled) / .headline(...)
 *
 * ON THE FRONTEND
 *   The baseline-vs-optimized chart, the speedup tiles and the ablation table on a paper's
 *   Benchmarks tab, all labelled "Sample".
 */
import { MetricDelta, MetricDirection } from '@/features/metrics/MetricDelta'
import type { Study, StudyMetric } from '@/features/papers/PaperProfile'

export interface SamplePoint {
  x: number
  baseline: number
  optimized: number
}

/** mulberry32: tiny, fast, good-enough deterministic PRNG for jitter. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** FNV-1a string hash -> 32-bit seed. */
function hash(text: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

export class SampleBenchmark {
  /** Marker every consumer can check: these numbers are illustrative. */
  readonly sample = true as const

  constructor(
    private readonly slug: string,
    readonly study: Study,
  ) {}

  metric(key: string): StudyMetric {
    const found = this.study.metrics.find((m) => m.key === key)
    if (!found) throw new Error(`Unknown study metric ${key}`)
    return found
  }

  /** Share of the technique's full gain that the enabled ablations account for (0..1). */
  coverage(enabled: ReadonlySet<string>): number {
    return this.study.ablations.reduce((sum, a) => sum + (enabled.has(a.key) ? a.effect : 0), 0)
  }

  /** Baseline and optimized values at every x for one metric, with ±2.5% deterministic jitter. */
  points(metricKey: string, enabled: ReadonlySet<string>): SamplePoint[] {
    const metric = this.metric(metricKey)
    const share = this.coverage(enabled)
    // gain is a multiplier on the baseline; partial ablations interpolate geometrically from 1
    const factor = metric.model.gain ** share
    const random = mulberry32(hash(`${this.slug}:${metric.key}`))
    const jitter = () => 1 + (random() - 0.5) * 0.05
    return this.study.x.values.map((x) => {
      const baseline = metric.model.base(x) * jitter()
      return { x, baseline: round(baseline), optimized: round(baseline * factor * jitter()) }
    })
  }

  /** Optimized vs baseline at the largest x: the headline comparison. */
  headline(metricKey: string, enabled: ReadonlySet<string>): { point: SamplePoint; delta: MetricDelta } {
    const metric = this.metric(metricKey)
    const pts = this.points(metricKey, enabled)
    const point = pts[pts.length - 1] ?? { x: 0, baseline: 0, optimized: 0 }
    const direction = metric.direction === 'lower' ? MetricDirection.LOWER : MetricDirection.HIGHER
    return { point, delta: MetricDelta.withDirection(direction, point.baseline, point.optimized) }
  }

  /** One row per ablation: the headline delta with ONLY that component removed. */
  ablationImpact(metricKey: string, enabled: ReadonlySet<string>): { key: string; label: string; without: MetricDelta }[] {
    return this.study.ablations
      .filter((a) => enabled.has(a.key))
      .map((a) => {
        const rest = new Set(enabled)
        rest.delete(a.key)
        return { key: a.key, label: a.label, without: this.headline(metricKey, rest).delta }
      })
  }
}

function round(value: number): number {
  const magnitude = Math.abs(value)
  let digits = 2
  if (magnitude >= 100) digits = 0
  else if (magnitude >= 10) digits = 1
  return Number(value.toFixed(digits))
}
