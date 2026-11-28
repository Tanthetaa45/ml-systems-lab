/*
 * WHAT THIS FILE IS FOR
 * Display data for each evidence class (label, one-line description, icon, colours), shared by
 * EvidenceBadge and the dashboard legend. Kept out of the component file so React Fast Refresh
 * works (a .tsx file should export only components).
 */
import { BookOpen, Calculator, Cpu, Sparkles, Waypoints, type LucideIcon } from 'lucide-react'

import type { EvidenceClass } from '@/types/api'

export const EVIDENCE: Record<EvidenceClass, { label: string; description: string; icon: LucideIcon; className: string }> = {
  MEASURED_CPU: {
    label: 'Measured · CPU',
    description: 'Timed on this machine’s CPU, with warm-up and repeats.',
    icon: Cpu,
    className: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300',
  },
  MEASURED_MPS: {
    label: 'Measured · GPU',
    description: 'Timed on the Apple GPU through PyTorch MPS.',
    icon: Sparkles,
    className: 'bg-cyan-500/10 text-cyan-700 ring-cyan-500/25 dark:text-cyan-300',
  },
  SIMULATED: {
    label: 'Simulated',
    description: 'Produced by our simulator; deterministic for a given seed.',
    icon: Waypoints,
    className: 'bg-violet-500/10 text-violet-700 ring-violet-500/25 dark:text-violet-300',
  },
  ANALYTICAL: {
    label: 'Analytical',
    description: 'Computed from a formula or cost model, not run.',
    icon: Calculator,
    className: 'bg-amber-500/10 text-amber-700 ring-amber-500/25 dark:text-amber-300',
  },
  PAPER_REPORTED: {
    label: 'Paper-reported',
    description: 'Copied from the paper for reference; never plotted as ours.',
    icon: BookOpen,
    className: 'bg-zinc-500/10 text-zinc-700 ring-zinc-500/20 dark:text-zinc-300',
  },
}
