/*
 * WHAT THIS FILE IS FOR
 * The hardware tag on a run or module: which device it targets (cpu, mps). Each device has its
 * own colour, the same hue as its "Measured" evidence class, so CPU numbers look like CPU runs.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   module.supportedDevices / experiment.device -> <DeviceBadge device="mps" />
 *
 * ON THE FRONTEND
 *   "▣ CPU" in emerald, "◈ GPU · MPS" in sky; unknown devices in neutral grey.
 */
import { Cpu, MonitorCog, Sparkles, type LucideIcon } from 'lucide-react'

import { cn } from '@/utils/cn'

const DEVICES: Record<string, { label: string; icon: LucideIcon; className: string }> = {
  cpu: { label: 'CPU', icon: Cpu, className: 'border-cpu/30 bg-cpu/8 text-cpu' },
  mps: { label: 'GPU · MPS', icon: Sparkles, className: 'border-mps/30 bg-mps/8 text-mps' },
}

export function DeviceBadge({ device, className }: { device: string; className?: string }) {
  const known = DEVICES[device.toLowerCase()]
  const Icon = known?.icon ?? MonitorCog
  return (
    <span
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded-md border px-1.5 font-mono text-[11px] font-medium whitespace-nowrap uppercase',
        known?.className ?? 'border-line bg-surface-raised text-fg-muted',
        className,
      )}
    >
      <Icon className="size-3" aria-hidden />
      {known?.label ?? device}
    </span>
  )
}
