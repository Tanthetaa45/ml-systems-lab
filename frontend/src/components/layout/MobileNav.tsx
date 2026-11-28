/*
 * WHAT THIS FILE IS FOR
 * The phone/tablet version of the sidebar: a glass drawer that slides in from the left over a
 * blurred backdrop. Closes on backdrop click, Escape, the X button, or after following a link.
 * Only mounted while open.
 *
 * ON THE FRONTEND
 *   Tap the ☰ button in the top bar on a narrow screen.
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
        className="animate-in fade-in-0 absolute inset-0 bg-zinc-950/30 backdrop-blur-sm duration-200 dark:bg-black/50"
      />
      <div className="glass-strong animate-in slide-in-from-left absolute inset-y-3 left-3 w-72 rounded-2xl p-4 duration-300">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="absolute top-4 right-4 inline-flex size-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-900/5 dark:hover:bg-white/5"
        >
          <X className="size-4" aria-hidden />
        </button>
        <SidebarContent onNavigate={onClose} />
      </div>
    </div>
  )
}
