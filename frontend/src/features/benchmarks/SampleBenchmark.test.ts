import { describe, expect, it } from 'vitest'

import { PaperProfile } from '@/features/papers/PaperProfile'

import { SampleBenchmark } from './SampleBenchmark'

const study = PaperProfile.of('paged-attention').study
if (!study) throw new Error('paged-attention must have a study')
const all = new Set(study.ablations.map((a) => a.key))

describe('SampleBenchmark', () => {
  it('is deterministic and always marked as sample', () => {
    const a = new SampleBenchmark('paged-attention', study)
    const b = new SampleBenchmark('paged-attention', study)
    expect(a.points('throughput', all)).toEqual(b.points('throughput', all))
    expect(a.sample).toBe(true)
  })

  it('has one point per x value', () => {
    const bench = new SampleBenchmark('paged-attention', study)
    expect(bench.points('kv_waste', all).map((p) => p.x)).toEqual([...study.x.values])
  })

  it('shows the full gain with every ablation on and none with all off', () => {
    const bench = new SampleBenchmark('paged-attention', study)
    expect(bench.headline('kv_waste', all).delta.verdict).toBe('improvement')
    expect(bench.headline('throughput', all).delta.verdict).toBe('improvement')
    const off = bench.headline('throughput', new Set())
    expect(Math.abs(off.delta.relative ?? 1)).toBeLessThan(0.08) // only jitter remains
  })

  it('reports what removing each enabled component costs', () => {
    const bench = new SampleBenchmark('paged-attention', study)
    const rows = bench.ablationImpact('throughput', all)
    expect(rows.map((r) => r.key)).toEqual(['blocks', 'cow', 'prefix'])
  })
})

describe('PaperProfile', () => {
  it('links papers to their milestone and falls back to an empty profile', () => {
    expect(PaperProfile.of('orca').milestone?.id).toBe('6')
    expect(PaperProfile.of('nope').study).toBeNull()
    expect(PaperProfile.of('nope').tags).toEqual([])
  })
})
