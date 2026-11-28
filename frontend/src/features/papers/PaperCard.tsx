/*
 * WHAT THIS FILE IS FOR
 * One paper in the library grid: monogram tile in the paper's colour, venue + year, short name,
 * full title, module count, and an arrow that slides on hover. The whole card is a link to
 * /papers/<slug>. PaperCardSkeleton is its loading placeholder.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PapersPage / Dashboard -> GET /api/papers -> one PaperSummary -> <PaperCard paper={...}/>
 */
import { ArrowUpRight, Boxes } from 'lucide-react'
import { Link } from 'react-router'

import { GlassCard } from '@/components/common/GlassCard'
import type { PaperSummary } from '@/types/api'
import { cn } from '@/utils/cn'

import { accentFor } from './accent'

export function PaperCard({ paper, compact = false }: { paper: PaperSummary; compact?: boolean }) {
  const accent = accentFor(paper.slug)
  return (
    <Link to={`/papers/${paper.slug}`} className="block h-full rounded-2xl" aria-label={`${paper.shortName}: ${paper.title}`}>
      <GlassCard interactive className={cn('h-full ring-1 ring-transparent transition', accent.ring)}>
        <div className={cn('flex h-full flex-col', compact ? 'p-5' : 'p-6')}>
          <div className="flex items-start justify-between gap-4">
            <span
              className={cn(
                'flex size-11 items-center justify-center rounded-xl bg-linear-to-br text-base font-bold text-white shadow-lg transition-transform duration-500 group-hover/card:scale-110 group-hover/card:-rotate-6',
                accent.gradient,
              )}
              aria-hidden
            >
              {paper.shortName.slice(0, 2)}
            </span>
            <span className="rounded-full border border-zinc-900/10 px-2.5 py-1 font-mono text-[11px] text-zinc-600 dark:border-white/10 dark:text-zinc-400">
              {paper.venue} {paper.year}
            </span>
          </div>

          <h3 className="mt-5 text-lg font-semibold tracking-tight">{paper.shortName}</h3>
          {!compact && (
            <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{paper.title}</p>
          )}

          <div className="mt-auto flex items-center justify-between pt-6 text-sm">
            <span className="flex items-center gap-1.5 text-zinc-500">
              <Boxes className="size-4" aria-hidden />
              {paper.moduleCount === 1 ? '1 module' : `${paper.moduleCount} modules`}
            </span>
            <ArrowUpRight
              className={cn(
                'size-5 transition-transform duration-300 group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5',
                accent.text,
              )}
              aria-hidden
            />
          </div>
        </div>
      </GlassCard>
    </Link>
  )
}

export function PaperCardSkeleton() {
  return (
    <div className="glass h-full rounded-2xl p-6" aria-hidden>
      <div className="flex justify-between">
        <div className="skeleton size-11 rounded-xl" />
        <div className="skeleton h-6 w-20 rounded-full" />
      </div>
      <div className="skeleton mt-5 h-5 w-1/2 rounded-md" />
      <div className="skeleton mt-3 h-3.5 w-full rounded-md" />
      <div className="skeleton mt-2 h-3.5 w-3/4 rounded-md" />
      <div className="skeleton mt-8 h-4 w-24 rounded-md" />
    </div>
  )
}
