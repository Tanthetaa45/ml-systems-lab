/*
 * WHAT THIS FILE IS FOR
 * One runnable module of a paper: name, module key + version, description, supported devices, and
 * how many config fields its JSON Schema defines (the future form's size).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   PaperDetailPage -> GET /api/papers/{slug}/modules -> one PaperModule -> <ModuleCard/>.
 *   Modules appear once the worker syncs its registry to the backend (Milestone 2b).
 */
import { Cpu, Settings2, Sparkles } from 'lucide-react'

import { GlassCard } from '@/components/common/GlassCard'
import type { PaperModule } from '@/types/api'

function countConfigFields(schema: Record<string, unknown>): number {
  const properties = schema.properties
  return properties && typeof properties === 'object' ? Object.keys(properties).length : 0
}

export function ModuleCard({ module }: { module: PaperModule }) {
  const fields = countConfigFields(module.configSchema)
  return (
    <GlassCard className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold tracking-tight">{module.name}</h3>
        <span className="rounded-md bg-violet-500/10 px-1.5 py-0.5 font-mono text-[11px] text-violet-700 dark:text-violet-300">
          v{module.version}
        </span>
      </div>
      <p className="mt-1 font-mono text-xs text-zinc-500">{module.moduleKey}</p>
      {module.description && (
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{module.description}</p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs">
        {module.supportedDevices.map((device) => (
          <span key={device} className="inline-flex items-center gap-1 rounded-full bg-zinc-900/5 px-2 py-1 font-medium dark:bg-white/5">
            {device === 'mps' ? <Sparkles className="size-3" aria-hidden /> : <Cpu className="size-3" aria-hidden />}
            {device.toUpperCase()}
          </span>
        ))}
        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-900/5 px-2 py-1 text-zinc-600 dark:bg-white/5 dark:text-zinc-400">
          <Settings2 className="size-3" aria-hidden />
          {fields === 1 ? '1 config field' : `${fields} config fields`}
        </span>
      </div>
    </GlassCard>
  )
}
