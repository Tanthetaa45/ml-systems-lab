/*
 * WHAT THIS FILE IS FOR
 * Static, hand-written facts about each paper that the backend does not store: focus-area tags,
 * which roadmap milestone implements it, the hardware it targets here, and the STUDY PLAN: the
 * baseline we compare against, the metrics we will measure, and the ablations (switches) the
 * benchmark will expose. It describes the experiment design, never results.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperCard / PaperDetailPage -> PaperProfile.of(slug) ->
 *   tags, milestone badge, "What we measure" list, and the study fed to SampleBenchmark.
 *
 * ON THE FRONTEND
 *   Tags and milestone on the paper cards; the Overview study plan and the Benchmarks tab layout
 *   (x-axis, metric switcher, ablation toggles) on a paper page.
 */
import { MILESTONES, type Milestone } from '@/features/roadmap/milestones'

export type Direction = 'lower' | 'higher'

/** One metric the study will report. `model` drives the SAMPLE generator only. */
export interface StudyMetric {
  key: string
  label: string
  unit: string
  direction: Direction
  question: string // what this metric answers, shown in the study plan
  model: { base: (x: number) => number; gain: number } // sample shape: baseline curve + optimized gain
}

/** One switchable part of the technique. `effect` scales the optimized gain when enabled. */
export interface StudyAblation {
  key: string
  label: string
  description: string
  effect: number // 0..1 share of the total gain this component accounts for (sample shape only)
}

export interface Study {
  baseline: string // what the paper improves on
  optimized: string // the paper's technique as implemented here
  x: { label: string; unit: string; values: readonly number[] }
  metrics: readonly StudyMetric[]
  ablations: readonly StudyAblation[]
}

interface ProfileData {
  tags: readonly string[]
  milestoneId: string
  devices: readonly string[]
  study: Study
}

const PROFILES: Record<string, ProfileData> = {
  'paged-attention': {
    tags: ['LLM serving', 'KV cache', 'Memory management'],
    milestoneId: '3',
    devices: ['cpu', 'mps'],
    study: {
      baseline: 'Contiguous KV cache (max-length reservation)',
      optimized: 'Paged KV cache (block tables)',
      x: { label: 'Concurrent sequences', unit: 'seqs', values: [4, 8, 16, 32, 64, 128] },
      metrics: [
        { key: 'kv_waste', label: 'KV cache waste', unit: '%', direction: 'lower', question: 'How much reserved KV memory holds no tokens?', model: { base: (x) => 58 + 6 * Math.log2(x), gain: 0.92 } },
        { key: 'throughput', label: 'Decode throughput', unit: 'tok/s', direction: 'higher', question: 'How many tokens per second fit in the same memory?', model: { base: (x) => 140 * Math.sqrt(x), gain: 1.9 } },
        { key: 'kv_peak', label: 'Peak KV memory', unit: 'GB', direction: 'lower', question: 'What is the peak KV footprint for the batch?', model: { base: (x) => 0.21 * x, gain: 0.6 } },
      ],
      ablations: [
        { key: 'blocks', label: 'Block tables', description: 'Fixed-size blocks instead of one max-length buffer', effect: 0.65 },
        { key: 'cow', label: 'Copy-on-write', description: 'Share blocks across parallel samples until they diverge', effect: 0.2 },
        { key: 'prefix', label: 'Prefix caching', description: 'Reuse blocks of a shared prompt prefix', effect: 0.15 },
      ],
    },
  },
  zero: {
    tags: ['Distributed training', 'Data parallelism', 'Memory partitioning'],
    milestoneId: '5',
    devices: ['cpu'],
    study: {
      baseline: 'Plain data parallelism (full replicas)',
      optimized: 'ZeRO partitioned model states',
      x: { label: 'Data-parallel ranks', unit: 'ranks', values: [1, 2, 4, 8] },
      metrics: [
        { key: 'mem_per_rank', label: 'Memory per rank', unit: 'GB', direction: 'lower', question: 'How much model state does each rank hold?', model: { base: () => 7.5, gain: 0.25 } },
        { key: 'step_time', label: 'Step time', unit: 'ms', direction: 'lower', question: 'What does partitioning cost in extra communication?', model: { base: (x) => 420 + 35 * x, gain: 1.08 } },
        { key: 'comm', label: 'Comm volume / step', unit: 'GB', direction: 'lower', question: 'How many bytes move between ranks per step?', model: { base: (x) => 1.4 * (x - 1 || 0.5), gain: 1.3 } },
      ],
      ablations: [
        { key: 'os', label: 'Stage 1 · optimizer states', description: 'Partition Adam moments across ranks', effect: 0.6 },
        { key: 'grad', label: 'Stage 2 · gradients', description: 'Reduce-scatter gradients instead of all-reduce', effect: 0.25 },
        { key: 'param', label: 'Stage 3 · parameters', description: 'Gather parameters on demand per layer', effect: 0.15 },
      ],
    },
  },
  orca: {
    tags: ['LLM serving', 'Scheduling', 'Batching'],
    milestoneId: '6',
    devices: ['cpu'],
    study: {
      baseline: 'Request-level batching',
      optimized: 'Iteration-level scheduling',
      x: { label: 'Request rate', unit: 'req/s', values: [1, 2, 4, 8, 12, 16] },
      metrics: [
        { key: 'p99', label: 'p99 latency', unit: 'ms', direction: 'lower', question: 'How long do the slowest requests wait under load?', model: { base: (x) => 180 + 22 * x * x, gain: 0.35 } },
        { key: 'throughput', label: 'Throughput', unit: 'tok/s', direction: 'higher', question: 'How many tokens are served per second at this rate?', model: { base: (x) => 95 * Math.min(x, 9), gain: 1.7 } },
        { key: 'queue', label: 'Mean queueing delay', unit: 'ms', direction: 'lower', question: 'How long does a request wait before its first iteration?', model: { base: (x) => 25 * x * 1.6, gain: 0.3 } },
      ],
      ablations: [
        { key: 'iteration', label: 'Iteration-level scheduling', description: 'Admit and retire requests every decoding step', effect: 0.7 },
        { key: 'selective', label: 'Selective batching', description: 'Batch only the operations that tolerate ragged shapes', effect: 0.3 },
      ],
    },
  },
  tvm: {
    tags: ['Compilers', 'Operator fusion', 'Memory planning'],
    milestoneId: '7',
    devices: ['cpu'],
    study: {
      baseline: 'Unfused graph interpreter',
      optimized: 'Compiled graph (fusion + planning)',
      x: { label: 'Batch size', unit: 'batch', values: [1, 2, 4, 8, 16, 32] },
      metrics: [
        { key: 'latency', label: 'Inference latency', unit: 'ms', direction: 'lower', question: 'How long does one forward pass take?', model: { base: (x) => 3.2 * x + 1.5, gain: 0.55 } },
        { key: 'peak_mem', label: 'Peak activation memory', unit: 'MB', direction: 'lower', question: 'How much intermediate memory does the plan need?', model: { base: (x) => 48 * x, gain: 0.45 } },
        { key: 'kernels', label: 'Kernel launches', unit: 'count', direction: 'lower', question: 'How many operators run after fusion?', model: { base: () => 212, gain: 0.38 } },
      ],
      ablations: [
        { key: 'fusion', label: 'Operator fusion', description: 'Fuse elementwise ops into their producers', effect: 0.55 },
        { key: 'planning', label: 'Memory planning', description: 'Reuse buffers whose lifetimes do not overlap', effect: 0.3 },
        { key: 'folding', label: 'Constant folding', description: 'Pre-compute subgraphs with constant inputs', effect: 0.15 },
      ],
    },
  },
  flexgen: {
    tags: ['Offloading', 'Throughput serving', 'Quantization'],
    milestoneId: '8',
    devices: ['cpu', 'mps'],
    study: {
      baseline: 'Layer-by-layer offloading',
      optimized: 'Policy-searched offloading',
      x: { label: 'Batch size', unit: 'batch', values: [8, 16, 32, 64, 128, 256] },
      metrics: [
        { key: 'throughput', label: 'Generation throughput', unit: 'tok/s', direction: 'higher', question: 'How many tokens per second with weights offloaded?', model: { base: (x) => 1.2 * Math.log2(x) ** 1.6, gain: 2.6 } },
        { key: 'gpu_mem', label: 'Peak device memory', unit: 'GB', direction: 'lower', question: 'How much accelerator memory does the policy use?', model: { base: (x) => 6 + 0.02 * x, gain: 0.55 } },
        { key: 'io', label: 'Host↔device traffic', unit: 'GB', direction: 'lower', question: 'How many bytes move over the interconnect per token?', model: { base: (x) => 12 + 0.05 * x, gain: 0.5 } },
      ],
      ablations: [
        { key: 'policy', label: 'LP policy search', description: 'Choose tensor placement by linear programming', effect: 0.5 },
        { key: 'quant', label: '4-bit compression', description: 'Group-wise quantize weights and KV cache', effect: 0.35 },
        { key: 'cpu', label: 'CPU attention', description: 'Compute attention where the KV cache lives', effect: 0.15 },
      ],
    },
  },
}

/** A paper's local profile. Flyweight per slug; unknown slugs get an empty profile. */
export class PaperProfile {
  private static readonly cache = new Map<string, PaperProfile>()

  private constructor(
    readonly slug: string,
    private readonly data: ProfileData | undefined,
  ) {}

  static of(slug: string): PaperProfile {
    let profile = PaperProfile.cache.get(slug)
    if (!profile) {
      profile = new PaperProfile(slug, PROFILES[slug])
      PaperProfile.cache.set(slug, profile)
    }
    return profile
  }

  get tags(): readonly string[] {
    return this.data?.tags ?? []
  }

  get devices(): readonly string[] {
    return this.data?.devices ?? []
  }

  get study(): Study | null {
    return this.data?.study ?? null
  }

  get milestone(): Milestone | undefined {
    return this.data ? MILESTONES.find((m) => m.id === this.data?.milestoneId) : undefined
  }
}
