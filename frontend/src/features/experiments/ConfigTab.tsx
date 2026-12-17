/*
 * WHAT THIS FILE IS FOR
 * The Config tab: everything needed to reproduce the run exactly. The config (with its SHA-256,
 * so two runs with identical configs are recognisable), the workload, and the environment
 * snapshot (Python/torch versions, machine) the worker reported.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ExperimentDetailPage (tab=config) -> experiment.config / workload / environment -> CodeBlocks.
 *
 * ON THE FRONTEND
 *   Three code panels with copy buttons.
 */
import { CodeBlock } from '@/components/ui/CodeBlock'
import { Panel } from '@/components/ui/Panel'
import type { ExperimentDetail } from '@/types/api'

export function ConfigTab({ experiment }: { experiment: ExperimentDetail }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Config" description={<span className="font-mono">sha256 {experiment.configSha256}</span>} className="lg:col-span-2">
        <CodeBlock value={experiment.config} />
      </Panel>
      <Panel title="Workload">
        <CodeBlock value={experiment.workload} />
      </Panel>
      <Panel title="Environment" description="Captured by the worker when the run starts">
        {experiment.environment ? <CodeBlock value={experiment.environment} /> : <p className="text-[13px] text-fg-muted">Not captured yet.</p>}
      </Panel>
    </div>
  )
}
