/*
 * WHAT THIS FILE IS FOR
 * The landing page backdrop: a tilted 3D wall of the five papers' pages drifting in alternating
 * columns. Adapted from the "3D Marquee" pattern (Aceternity UI, via 21st.dev) but rebuilt with CSS
 * keyframes (no motion library) and with typeset paper pages instead of screenshots.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   LandingPage hero -> <PaperMarquee /> -> PaperSheet.columns() -> <PaperSheetCard /> per page.
 *
 * ON THE FRONTEND
 *   Behind the hero text: columns of paper pages tilted back in perspective, scrolling slowly up and
 *   down. Only transform is animated; with prefers-reduced-motion the wall stands still.
 */
import type { CSSProperties } from 'react'

import { PaperSheet } from '@/features/landing/PaperSheet'
import { cn } from '@/utils/cn'

import { PaperFigure } from './PaperFigure'

const COLUMNS = 5
const PER_COLUMN = 5
// Lines of "body text" as widths in %, so the pages read as text without real copy.
const BODY = [100, 96, 100, 88, 100, 72]
const DURATIONS = [95, 120, 105, 130, 110] // seconds per loop; uneven so columns never sync

function TextLines({ widths, className }: { widths: readonly number[]; className?: string }) {
  return (
    <div className={cn('grid gap-[5px]', className)}>
      {widths.map((w, i) => (
        <span key={i} className="h-[3px] rounded-full bg-fg/12" style={{ width: `${w}%` }} />
      ))}
    </div>
  )
}

/** One typeset page. Title pages carry the header block; method pages a section and big figure. */
export function PaperSheetCard({ sheet }: { sheet: PaperSheet }) {
  return (
    <article className="flex h-[400px] w-[300px] shrink-0 flex-col rounded-[3px] bg-surface px-6 py-6 shadow-pop ring-1 ring-line">
      {sheet.page === 'title' ? (
        <>
          <p className="text-center font-mono text-[8px] tracking-[0.2em] text-fg-muted uppercase">{sheet.venue}</p>
          <h3 className="mt-3 text-center font-serif text-[15px] leading-snug font-semibold text-fg">{sheet.title}</h3>
          <p className="mt-2 line-clamp-2 text-center font-serif text-[8.5px] leading-snug text-fg-muted italic">{sheet.authors}</p>
          <p className="mt-4 text-center font-serif text-[9px] font-semibold text-fg">Abstract</p>
          <TextLines widths={BODY} className="mt-2 px-3" />
          <div className="mt-4 rounded-[2px] border border-line p-2">
            <PaperFigure kind={sheet.figure} />
          </div>
          <div className="mt-4 grid flex-1 grid-cols-2 gap-4 overflow-hidden">
            <TextLines widths={BODY} />
            <TextLines widths={[...BODY].reverse()} />
          </div>
        </>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <TextLines widths={[...BODY, 100, 84]} />
            <TextLines widths={[100, 92, 100, ...BODY.slice(2)]} />
          </div>
          <p className="mt-4 font-serif text-[10px] font-semibold text-fg">{sheet.methodHeading}</p>
          <div className="mt-2 rounded-[2px] border border-line p-2">
            <PaperFigure kind={sheet.figure} />
          </div>
          <p className="mt-1.5 font-serif text-[8px] leading-snug text-fg-muted">
            <span className="font-semibold text-fg">Figure 2.</span> {sheet.caption}
          </p>
          <div className="mt-4 grid flex-1 grid-cols-2 gap-4 overflow-hidden">
            <TextLines widths={BODY} />
            <TextLines widths={BODY.slice(1)} />
          </div>
          <p className="mt-2 text-center font-mono text-[8px] text-fg-muted">{sheet.shortName}</p>
        </>
      )}
    </article>
  )
}

export function PaperMarquee({ className }: { className?: string }) {
  const columns = PaperSheet.columns(COLUMNS, PER_COLUMN)
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <div className="absolute top-1/2 left-1/2 size-[1900px] -translate-x-[38%] -translate-y-[46%] scale-[0.55] sm:scale-[0.7] lg:scale-[0.85]">
        <div
          className="grid size-full origin-center grid-cols-5 gap-10 transform-3d"
          style={{ transform: 'rotateX(52deg) rotateZ(-38deg)' }}
        >
          {columns.map((sheets, col) => (
            <div key={col} className="h-full overflow-visible">
              <div
                className={cn('flex flex-col will-change-transform', col % 2 === 0 ? 'animate-marquee-up' : 'animate-marquee-down')}
                style={{ '--marquee-duration': `${DURATIONS[col] ?? 100}s` } as CSSProperties}
              >
                {/* two identical copies: the track moves by exactly one copy (-50%) and loops */}
                {[0, 1].map((copy) => (
                  <div key={copy} className="flex flex-col gap-10 pb-10">
                    {sheets.map((sheet, row) => <PaperSheetCard key={`${copy}-${row}-${sheet.key}`} sheet={sheet} />)}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
