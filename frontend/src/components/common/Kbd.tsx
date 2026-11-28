/*
 * WHAT THIS FILE IS FOR
 * Renders a keyboard key ("⌘", "K", "esc") as a small keycap, plus a helper that picks the right
 * modifier symbol for the user's OS.
 *
 * ON THE FRONTEND
 *   The "⌘K" hint on the search button and the key hints in the command palette.
 */
import type { ReactNode } from 'react'

import { cn } from '@/utils/cn'

export function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-zinc-900/10 bg-white/60 px-1.5 font-mono text-[11px] font-medium text-zinc-500 shadow-[inset_0_-1px_0_rgb(0_0_0/0.06)] dark:border-white/10 dark:bg-white/5 dark:text-zinc-400',
        className,
      )}
    >
      {children}
    </kbd>
  )
}
