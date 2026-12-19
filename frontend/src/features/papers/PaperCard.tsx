/*
 * WHAT THIS FILE IS FOR
 * One paper as a card for the Papers grid view: venue + year, name and title, focus-area tags,
 * target hardware, and where it stands (modules registered, roadmap milestone).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PapersPage (view=cards) -> <PaperCard paper index /> -> PaperProfile.of(slug) for the local facts.
 *
 * ON THE FRONTEND
 *   A clickable card that lifts slightly on hover; the whole card links to the paper page.
 */
import { ArrowUpRight, Boxes } from 'lucide-react'
import { Link } from 'react-router'

import { DeviceBadge } from '@/components/common/DeviceBadge'
import { type DotTone, StatusDot } from '@/components/common/StatusDot'
import type { MilestoneStatus } from '@/features/roadmap/milestones'
import type { PaperSummary } from '@/types/api'
import { cn } from '@/utils/cn'
import { stagger } from '@/utils/motion'

import { PaperProfile } from './PaperProfile'

const MILESTONE_TONE: Record<MilestoneStatus, DotTone> = { done: 'ok', active: 'info', planned: 'muted' }

/** Venue chip colour: one restrained hue per venue family, so the grid scans by venue. */
const VENUE_TONE: Record<string, string> = {
  SOSP: 'text-violet-600 dark:text-violet-300 border-violet-500/25 bg-violet-500/8',
  OSDI: 'text-sky-700 dark:text-sky-300 border-sky-500/25 bg-sky-500/8',
  SC: 'text-amber-700 dark:text-amber-300 border-amber-500/25 bg-amber-500/8',
  ICML: 'text-emerald-700 dark:text-emerald-300 border-emerald-500/25 bg-emerald-500/8',
}

export function PaperCard({ paper, index }: { paper: PaperSummary; index: number }) {
  const profile = PaperProfile.of(paper.slug)
  const milestone = profile.milestone
  return (
    <Link
      to={`/papers/${paper.slug}`}
      style={stagger(index)}
      className="stagger group relative flex flex-col rounded-lg border border-line bg-surface p-4 shadow-panel transition-[transform,box-shadow,border-color] duration-200 ease-out hover:-translate-y-0.5 hover:border-line-strong hover:shadow-pop focus-visible:-translate-y-0.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={cn('inline-flex h-5 items-center rounded-md border px-1.5 font-mono text-[11px] font-medium', VENUE_TONE[paper.venue] ?? 'border-line text-fg-muted')}>
          {paper.venue} ’{String(paper.year).slice(2)}
        </span>
        <ArrowUpRight className="size-4 text-fg-muted opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100" aria-hidden />
      </div>

      <h3 className="mt-3 text-[15px] font-semibold tracking-tight text-fg">{paper.shortName}</h3>
      <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-fg-muted">{paper.title}</p>

      {profile.tags.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Focus areas">
          {profile.tags.map((tag) => (
            <li key={tag} className="rounded-md bg-surface-hover px-1.5 py-0.5 text-[11px] text-fg-muted">{tag}</li>
          ))}
        </ul>
      )}

      <div className="min-h-4 flex-1" aria-hidden />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <span className="flex items-center gap-3 text-[12px] text-fg-muted">
          <span className="flex items-center gap-1" title="Modules registered by the worker">
            <Boxes className="size-3.5" aria-hidden />
            <span className="metric text-fg">{paper.moduleCount}</span> modules
          </span>
          {milestone && (
            <span className="flex items-center gap-1.5" title={milestone.title}>
              <StatusDot tone={MILESTONE_TONE[milestone.status]} pulse={milestone.status === 'active'} />M{milestone.id}
            </span>
          )}
        </span>
        <span className="flex gap-1">
          {profile.devices.map((d) => (
            <DeviceBadge key={d} device={d} />
          ))}
        </span>
      </div>
    </Link>
  )
}
