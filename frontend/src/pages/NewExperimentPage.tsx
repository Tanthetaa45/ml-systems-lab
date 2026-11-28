/*
 * WHAT THIS FILE IS FOR
 * The "New experiment" flow (/experiments/new). The form needs the experiment API (next backend
 * step) and synced module schemas (Milestone 2b), so for now it previews the four steps the form
 * will have, honestly marked as upcoming.
 */
import { ClipboardCheck, Dices, Plus, Settings2, SquareStack, type LucideIcon } from 'lucide-react'

import { EmptyState } from '@/components/common/EmptyState'
import { GlassCard } from '@/components/common/GlassCard'
import { PageHeader } from '@/components/common/PageHeader'
import { Reveal } from '@/components/common/Reveal'

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: SquareStack, title: 'Choose a module', text: 'Pick a paper and one of its runnable module versions.' },
  { icon: Settings2, title: 'Configure', text: 'A form generated from the module’s JSON Schema, validated live.' },
  { icon: Dices, title: 'Workload & seed', text: 'Use a saved workload template or define one; set the seed and device.' },
  { icon: ClipboardCheck, title: 'Review & run', text: 'Save as a draft or queue it straight away.' },
]

export function NewExperimentPage() {
  return (
    <>
      <PageHeader
        eyebrow="Create"
        icon={Plus}
        title="New experiment"
        description="Configure a run once; the lab records everything needed to reproduce it bit-for-bit."
      />
      <div className="grid gap-4 md:grid-cols-4">
        {STEPS.map((step, index) => {
          const Icon = step.icon
          return (
            <Reveal key={step.title} delay={index * 80} className="h-full">
              <GlassCard className="h-full p-5">
                <div className="flex items-center justify-between">
                  <span className="flex size-9 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 dark:text-violet-300">
                    <Icon className="size-[18px]" aria-hidden />
                  </span>
                  <span className="font-mono text-xs text-zinc-400">Step {index + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{step.text}</p>
              </GlassCard>
            </Reveal>
          )
        })}
      </div>
      <Reveal delay={200} className="mt-6">
        <GlassCard spotlight={false}>
          <EmptyState
            icon={Settings2}
            title="The form unlocks with the experiment API"
            description="Creating experiments needs POST /api/experiments (next backend step) and module schemas synced from the worker (Milestone 2b)."
          />
        </GlassCard>
      </Reveal>
    </>
  )
}
