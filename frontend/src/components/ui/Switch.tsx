/*
 * WHAT THIS FILE IS FOR
 * An accessible on/off switch (role="switch") with a knob that slides via transform.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   BenchmarkPreview ablation toggles -> <Switch checked onChange label />
 *
 * ON THE FRONTEND
 *   The "Copy-on-write ●━" style toggles that switch a technique's components on and off.
 */
import { cn } from '@/utils/cn'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string // accessible name
  disabled?: boolean
}

export function Switch({ checked, onChange, label, disabled = false }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative inline-flex h-[18px] w-8 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-50',
        checked ? 'border-accent bg-accent' : 'border-line-strong bg-surface-hover',
      )}
    >
      <span
        aria-hidden
        className={cn(
          'size-3 rounded-full bg-white shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)]',
          checked ? 'translate-x-[15px]' : 'translate-x-[2px]',
        )}
      />
    </button>
  )
}
