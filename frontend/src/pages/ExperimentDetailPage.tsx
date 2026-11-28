/*
 * WHAT THIS FILE IS FOR
 * One experiment (/experiments/:id). Needs GET /api/experiments/{id} (next backend step); until
 * then it explains what this page will show.
 */
import { ArrowLeft, Microscope } from 'lucide-react'
import { Link, useParams } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { EmptyState } from '@/components/common/EmptyState'
import { GlassCard } from '@/components/common/GlassCard'
import { cn } from '@/utils/cn'

export function ExperimentDetailPage() {
  const { id = '' } = useParams()
  return (
    <>
      <Link to="/experiments" className={cn(buttonClasses({ variant: 'ghost', size: 'sm' }), '-ml-3 mb-6')}>
        <ArrowLeft className="size-4" aria-hidden />
        All experiments
      </Link>
      <GlassCard spotlight={false}>
        <EmptyState
          icon={Microscope}
          title="Experiment details arrive with the experiment API"
          description={
            <>
              This page will show <code className="font-mono text-xs">{id}</code> live: status timeline, config, seed and
              device, metrics with evidence badges, a streaming log tail and downloadable artifacts.
            </>
          }
        />
      </GlassCard>
    </>
  )
}
