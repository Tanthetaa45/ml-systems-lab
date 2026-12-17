/*
 * WHAT THIS FILE IS FOR
 * Read-only monospace block for JSON (configs, workloads, environment snapshots), with a copy
 * button. Pretty-prints objects; strings are shown as-is.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   ConfigTab / ComparePage -> <CodeBlock value={experiment.config} />
 *
 * ON THE FRONTEND
 *   The grey code panels on the Config tab of an experiment.
 */
import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

import { cn } from '@/utils/cn'

export function CodeBlock({ value, className }: { value: unknown; className?: string }) {
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    await navigator.clipboard.writeText(text)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500) // flip the icon back after a moment
  }

  return (
    <div className={cn('group relative rounded-md border border-line bg-bg', className)}>
      <button
        type="button"
        onClick={() => void copy()}
        aria-label="Copy to clipboard"
        className="absolute top-2 right-2 rounded p-1 text-fg-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-fg focus-visible:opacity-100"
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
      <pre className="max-h-96 overflow-auto p-3 font-mono text-[12px] leading-5">{text}</pre>
    </div>
  )
}
