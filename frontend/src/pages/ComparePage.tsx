/*
 * WHAT THIS FILE IS FOR
 * Side-by-side comparison of 2–5 experiments (/compare): aligned summary metrics and a config diff.
 * Needs GET /api/experiments/compare (Milestone 4); for now it explains the rules it will follow.
 */
import { GitCompareArrows, ShieldCheck } from 'lucide-react'

import { EmptyState } from '@/components/common/EmptyState'
import { GlassCard } from '@/components/common/GlassCard'
import { PageHeader } from '@/components/common/PageHeader'
import { Reveal } from '@/components/common/Reveal'

export function ComparePage() {
  return (
    <>
      <PageHeader
        eyebrow="Analysis"
        icon={GitCompareArrows}
        title="Compare experiments"
        description="Put 2–5 runs side by side: aligned summary metrics, a config diff, and evidence badges on every number."
      />
      <Reveal delay={80}>
        <GlassCard spotlight={false}>
          <EmptyState
            icon={ShieldCheck}
            title="Comparisons arrive in Milestone 4"
            description="One rule is already decided: our CPU timings are never plotted on the same axis as a paper’s GPU numbers. Different evidence, different charts."
          />
        </GlassCard>
      </Reveal>
    </>
  )
}
