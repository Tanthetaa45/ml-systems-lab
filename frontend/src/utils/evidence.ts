/*
 * WHAT THIS FILE IS FOR
 * Display data for each evidence class (label, one-line description, icon, colours), shared by
 * EvidenceBadge and the dashboard legend. Kept out of the component file so React Fast Refresh
 * works (a .tsx file should export only components).
 */
import { BookOpen, Calculator, Cpu, Sparkles, Waypoints, type LucideIcon } from 'lucide-react'

import type { EvidenceClass } from '@/types/api'

export const EVIDENCE: Record<EvidenceClass, { label: string; description: string; icon: LucideIcon; className: string; stroke: string }> = {
  MEASURED_CPU: {
    label: 'Measured · CPU',
    description: 'Timed on this machine’s CPU, with warm-up and repeats.',
    icon: Cpu,
    className: 'text-emerald-700 dark:text-emerald-400',
    stroke: '#10b981', // line colour in metric charts
  },
  MEASURED_MPS: {
    label: 'Measured · GPU',
    description: 'Timed on the Apple GPU through PyTorch MPS.',
    icon: Sparkles,
    className: 'text-sky-700 dark:text-sky-400',
    stroke: '#0ea5e9', // line colour in metric charts
  },
  SIMULATED: {
    label: 'Simulated',
    description: 'Produced by our simulator; deterministic for a given seed.',
    icon: Waypoints,
    className: 'text-indigo-700 dark:text-indigo-400',
    stroke: '#6366f1', // line colour in metric charts
  },
  ANALYTICAL: {
    label: 'Analytical',
    description: 'Computed from a formula or cost model, not run.',
    icon: Calculator,
    className: 'text-amber-700 dark:text-amber-400',
    stroke: '#f59e0b', // line colour in metric charts
  },
  PAPER_REPORTED: {
    label: 'Paper-reported',
    description: 'Copied from the paper for reference; never plotted as ours.',
    icon: BookOpen,
    className: 'text-fg-muted',
    stroke: '#a1a1aa', // line colour in metric charts
  },
}
