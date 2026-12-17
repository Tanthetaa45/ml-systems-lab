/*
 * WHAT THIS FILE IS FOR
 * The Submit / Cancel / Rerun buttons of one experiment. Which buttons appear is decided by
 * ExperimentLifecycle (Submit only for drafts, Cancel only while cancellable, Rerun always).
 * Each click is a React Query mutation; on success the experiment caches are refreshed, and a
 * rerun navigates to the new experiment.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   click -> experimentApi.submit|cancel|rerun -> POST /api/experiments/{id}/... (ExperimentController)
 *   -> ExperimentService changes the status -> invalidate ['experiments'] -> pages refetch.
 *
 * ON THE FRONTEND
 *   The buttons at the top right of an experiment page; errors appear as a red line under them
 *   (e.g. 409 "Cannot cancel a COMPLETED experiment").
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Play, RotateCcw, Square } from 'lucide-react'
import { useNavigate } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { experimentApi, experimentKeys } from '@/services/api/experiments'
import { describeError } from '@/services/http-client'
import type { ExperimentDetail } from '@/types/api'

import { ExperimentLifecycle } from './ExperimentLifecycle'

type Action = 'submit' | 'cancel' | 'rerun'

export function ExperimentActions({ experiment }: { experiment: ExperimentDetail }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const lifecycle = ExperimentLifecycle.of(experiment.status)

  const mutation = useMutation({
    mutationFn: (action: Action) => {
      switch (action) {
        case 'submit':
          return experimentApi.submit(experiment.id)
        case 'cancel':
          return experimentApi.cancel(experiment.id)
        case 'rerun':
          return experimentApi.rerun(experiment.id)
      }
    },
    onSuccess: async (result, action) => {
      await queryClient.invalidateQueries({ queryKey: experimentKeys.all })
      if (action === 'rerun') await navigate(`/experiments/${result.id}`)
    },
  })

  const busy = mutation.isPending
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-2">
        {lifecycle.canSubmit && (
          <button type="button" disabled={busy} onClick={() => mutation.mutate('submit')} className={buttonClasses({ variant: 'primary' })}>
            <Play className="size-3.5" aria-hidden /> Submit
          </button>
        )}
        {lifecycle.canCancel(experiment.cancelRequested) && (
          <button type="button" disabled={busy} onClick={() => mutation.mutate('cancel')} className={buttonClasses({ variant: 'danger' })}>
            <Square className="size-3.5" aria-hidden /> Cancel
          </button>
        )}
        {experiment.cancelRequested && !lifecycle.isTerminal && (
          <span className="text-[12px] text-fg-muted">Cancel requested…</span>
        )}
        {lifecycle.canRerun && (
          <button type="button" disabled={busy} onClick={() => mutation.mutate('rerun')} className={buttonClasses()}>
            <RotateCcw className="size-3.5" aria-hidden /> Rerun
          </button>
        )}
      </div>
      {mutation.isError && (
        <p role="alert" className="text-[12px] text-rose-600 dark:text-rose-400">
          {describeError(mutation.error)}
        </p>
      )}
    </div>
  )
}
