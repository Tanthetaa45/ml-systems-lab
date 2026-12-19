/*
 * WHAT THIS FILE IS FOR
 * Knows which way is "better" for a metric and turns two values into a judged change:
 *   latency 42 ms -> 31 ms  = -26% , improvement     (lower is better: time, memory, waste)
 *   throughput 900 -> 1200  = +33% , improvement     (higher is better: tok/s, req/s, speedup)
 *   anything unrecognised   = change shown, but neutral (we never guess a verdict)
 * The direction is inferred from the unit first, then from the metric name.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ComparePage (Δ column vs the first run) and the Benchmarks preview (optimized vs baseline) ->
 *   MetricDelta.between(name, unit, reference, candidate) -> <DeltaBadge delta />.
 *
 * ON THE FRONTEND
 *   Green "▼ 26.2%" for a faster run, rose "▲ 8.0%" for a regression, grey when no verdict applies.
 */
export type MetricDirectionKind = 'lower' | 'higher' | 'neutral'
export type DeltaVerdict = 'improvement' | 'regression' | 'unchanged' | 'neutral'

/** Which way is better for one metric. Flyweight: three shared instances. */
export class MetricDirection {
  static readonly LOWER = new MetricDirection('lower')
  static readonly HIGHER = new MetricDirection('higher')
  static readonly NEUTRAL = new MetricDirection('neutral')

  private static readonly LOWER_UNITS = /^(ns|us|µs|ms|s|sec|min|b|kb|kib|mb|mib|gb|gib|bytes|%waste|j|joules)$/i
  private static readonly HIGHER_UNITS = /(\/s|per[_ ]?s(ec)?|ops|flops|x|×)$/i
  private static readonly LOWER_NAMES = /(latency|time|duration|ttft|tpot|memory|mem|vram|rss|bytes|waste|fragment|stall|loss|error|cost)/i
  private static readonly HIGHER_NAMES = /(throughput|tokens_per|tok_s|qps|rps|speedup|utili[sz]ation|hit_rate|accuracy|bandwidth|occupancy)/i

  private constructor(readonly kind: MetricDirectionKind) {}

  /** Infers the direction from the unit (most reliable), falling back to the metric name. */
  static infer(name: string, unit: string): MetricDirection {
    const u = unit.trim()
    if (MetricDirection.HIGHER_UNITS.test(u)) return MetricDirection.HIGHER
    if (MetricDirection.LOWER_UNITS.test(u)) return MetricDirection.LOWER
    if (MetricDirection.HIGHER_NAMES.test(name)) return MetricDirection.HIGHER
    if (MetricDirection.LOWER_NAMES.test(name)) return MetricDirection.LOWER
    return MetricDirection.NEUTRAL
  }
}

/** A judged change from a reference value to a candidate value. Immutable. */
export class MetricDelta {
  /** Changes smaller than this (relative) count as "unchanged": run-to-run noise, not a result. */
  static readonly NOISE = 0.005

  private constructor(
    readonly reference: number,
    readonly candidate: number,
    readonly direction: MetricDirection,
  ) {}

  static between(name: string, unit: string, reference: number, candidate: number): MetricDelta {
    return new MetricDelta(reference, candidate, MetricDirection.infer(name, unit))
  }

  static withDirection(direction: MetricDirection, reference: number, candidate: number): MetricDelta {
    return new MetricDelta(reference, candidate, direction)
  }

  /** Relative change, e.g. -0.262 for -26.2%. Null when the reference is 0 (undefined ratio). */
  get relative(): number | null {
    return this.reference === 0 ? null : (this.candidate - this.reference) / Math.abs(this.reference)
  }

  /** "2.4×" style factor in the better direction (baseline / optimized for lower-is-better). */
  get speedup(): number | null {
    if (this.reference === 0 || this.candidate === 0) return null
    if (this.direction === MetricDirection.LOWER) return this.reference / this.candidate
    if (this.direction === MetricDirection.HIGHER) return this.candidate / this.reference
    return null
  }

  get verdict(): DeltaVerdict {
    const rel = this.relative
    if (rel === null) return 'neutral'
    if (Math.abs(rel) < MetricDelta.NOISE) return 'unchanged'
    if (this.direction === MetricDirection.NEUTRAL) return 'neutral'
    const wentDown = rel < 0
    return wentDown === (this.direction === MetricDirection.LOWER) ? 'improvement' : 'regression'
  }

  /** "+33.3%" / "-26.2%" / "±0%"; "—" when undefined. */
  formatRelative(): string {
    const rel = this.relative
    if (rel === null) return '—'
    if (Math.abs(rel) < MetricDelta.NOISE) return '±0%'
    const pct = Math.abs(rel * 100)
    return `${rel > 0 ? '+' : '−'}${pct >= 100 ? pct.toFixed(0) : pct.toFixed(1)}%`
  }
}
