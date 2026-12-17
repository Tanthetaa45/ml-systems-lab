/*
 * WHAT THIS FILE IS FOR
 * The phone/tablet version of the sidebar: a bordered drawer that slides in from the left over a
 * dimmed backdrop. Closes on backdrop click, Escape, the X button, or after following a link.
 * Only mounted while open.
 *
 * ON THE FRONTEND
 *   On phones/tablets: the menu button slides this panel in from the left over a dim backdrop.
 */
import { X } from 'lucide-react'
import { useEffect } from 'react'

import { SidebarContent } from './SidebarContent'

export function MobileNav({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
      <div
        aria-hidden
        onClick={onClose}
        className="animate-in fade-in-0 absolute inset-0 bg-black/40 duration-150"
      />
      <div className="animate-in slide-in-from-left absolute inset-y-0 left-0 w-64 border-r border-line bg-surface duration-200">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="absolute top-2.5 right-2 z-10 inline-flex size-7 items-center justify-center rounded-md text-fg-muted hover:bg-surface-hover hover:text-fg"
        >
          <X className="size-4" aria-hidden />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  )
}
