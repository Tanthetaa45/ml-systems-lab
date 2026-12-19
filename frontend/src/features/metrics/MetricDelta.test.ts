import { describe, expect, it } from 'vitest'

import { MetricDelta, MetricDirection } from './MetricDelta'

describe('MetricDirection.infer', () => {
  it('reads the unit first', () => {
    expect(MetricDirection.infer('p50', 'ms')).toBe(MetricDirection.LOWER)
    expect(MetricDirection.infer('p50', 'GiB')).toBe(MetricDirection.LOWER)
    expect(MetricDirection.infer('decode', 'tok/s')).toBe(MetricDirection.HIGHER)
    expect(MetricDirection.infer('gain', 'x')).toBe(MetricDirection.HIGHER)
  })

  it('falls back to the name, and stays neutral when unsure', () => {
    expect(MetricDirection.infer('kv_cache_waste', '%')).toBe(MetricDirection.LOWER)
    expect(MetricDirection.infer('throughput', '')).toBe(MetricDirection.HIGHER)
    expect(MetricDirection.infer('step', 'count')).toBe(MetricDirection.NEUTRAL)
  })
})

describe('MetricDelta', () => {
  it('judges a lower latency as an improvement and reports the speedup', () => {
    const d = MetricDelta.between('latency', 'ms', 40, 30)
    expect(d.verdict).toBe('improvement')
    expect(d.formatRelative()).toBe('−25.0%')
    expect(d.speedup).toBeCloseTo(1.333, 3)
  })

  it('judges a lower throughput as a regression', () => {
    expect(MetricDelta.between('throughput', 'tok/s', 1000, 900).verdict).toBe('regression')
  })

  it('treats noise as unchanged and an unknown direction as neutral', () => {
    expect(MetricDelta.between('latency', 'ms', 100, 100.2).verdict).toBe('unchanged')
    expect(MetricDelta.between('blocks', 'count', 10, 20).verdict).toBe('neutral')
  })

  it('has no ratio against a zero reference', () => {
    const d = MetricDelta.between('latency', 'ms', 0, 5)
    expect(d.relative).toBeNull()
    expect(d.formatRelative()).toBe('—')
  })
})
