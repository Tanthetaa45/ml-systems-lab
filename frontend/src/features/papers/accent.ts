/*
 * WHAT THIS FILE IS FOR
 * Gives each paper its own colour identity (gradient, glow, text tint), so PagedAttention always
 * looks violet, ZeRO always cyan, and so on, across cards, headers and the dashboard.
 * Class names are written out in full because Tailwind only generates classes it can see in code.
 */
export interface PaperAccent {
  gradient: string // for icons / bars: bg-linear-to-br + these stops
  glow: string // blurred blob behind headers
  text: string // tinted text
  ring: string // hover ring
}

const ACCENTS: Record<string, PaperAccent> = {
  'paged-attention': {
    gradient: 'from-violet-500 to-fuchsia-500',
    glow: 'bg-violet-500/30',
    text: 'text-violet-600 dark:text-violet-300',
    ring: 'group-hover/card:ring-violet-500/40',
  },
  zero: {
    gradient: 'from-cyan-400 to-blue-500',
    glow: 'bg-cyan-500/30',
    text: 'text-cyan-700 dark:text-cyan-300',
    ring: 'group-hover/card:ring-cyan-500/40',
  },
  orca: {
    gradient: 'from-emerald-400 to-teal-500',
    glow: 'bg-emerald-500/30',
    text: 'text-emerald-700 dark:text-emerald-300',
    ring: 'group-hover/card:ring-emerald-500/40',
  },
  tvm: {
    gradient: 'from-amber-400 to-orange-500',
    glow: 'bg-amber-500/30',
    text: 'text-amber-700 dark:text-amber-300',
    ring: 'group-hover/card:ring-amber-500/40',
  },
  flexgen: {
    gradient: 'from-rose-400 to-pink-500',
    glow: 'bg-rose-500/30',
    text: 'text-rose-700 dark:text-rose-300',
    ring: 'group-hover/card:ring-rose-500/40',
  },
}

const FALLBACK: PaperAccent = {
  gradient: 'from-zinc-400 to-zinc-600',
  glow: 'bg-zinc-500/25',
  text: 'text-zinc-700 dark:text-zinc-300',
  ring: 'group-hover/card:ring-zinc-500/40',
}

export function accentFor(slug: string): PaperAccent {
  return ACCENTS[slug] ?? FALLBACK
}
