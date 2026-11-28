/*
 * WHAT THIS FILE IS FOR
 * Wrap anything in <Reveal> and it fades/slides/un-blurs into place the first time it scrolls into
 * view. `delay` (ms) staggers siblings. The motion itself lives in index.css ([data-reveal]) and is
 * disabled for users who prefer reduced motion.
 *
 * ON THE FRONTEND
 *   Sections and cards gently appearing as you scroll down a page.
 */
import type { CSSProperties, ReactNode } from 'react'

import { useInView } from '@/hooks/useInView'

interface RevealProps {
  children: ReactNode
  delay?: number
  className?: string
}

export function Reveal({ children, delay = 0, className }: RevealProps) {
  const [ref, inView] = useInView<HTMLDivElement>()
  return (
    <div
      ref={ref}
      data-reveal={inView ? 'visible' : 'hidden'}
      style={{ '--reveal-delay': `${delay}ms` } as CSSProperties}
      className={className}
    >
      {children}
    </div>
  )
}
