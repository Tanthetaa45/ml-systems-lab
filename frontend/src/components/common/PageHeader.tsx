/*
 * WHAT THIS FILE IS FOR
 * The consistent top of every page: a small eyebrow label with icon, a big title (optionally with a
 * gradient word), a description, and an actions slot on the right.
 *
 * ON THE FRONTEND
 *   "Paper library", "Experiments", "Compare" ... headings.
 */
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

import { Reveal } from './Reveal'

interface PageHeaderProps {
  eyebrow: string
  icon: LucideIcon
  title: ReactNode
  description: ReactNode
  actions?: ReactNode
}

export function PageHeader({ eyebrow, icon: Icon, title, description, actions }: PageHeaderProps) {
  return (
    <Reveal className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1 text-xs font-medium text-violet-700 dark:text-violet-300">
          <Icon className="size-3.5" aria-hidden />
          {eyebrow}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-relaxed text-zinc-600 dark:text-zinc-400">{description}</p>
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-3">{actions}</div>}
    </Reveal>
  )
}
