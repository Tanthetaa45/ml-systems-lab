/*
 * WHAT THIS FILE IS FOR
 * The ambient backdrop behind every page: three large, heavily blurred colour blobs drifting slowly
 * (the "aurora"), a faint measurement grid, and a soft vignette. Fixed to the viewport, behind all
 * content, and ignored by the mouse and screen readers.
 *
 * ON THE FRONTEND
 *   The moving violet / cyan / fuchsia glow that the glass panels blur.
 */
export function AuroraBackground() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="bg-grid absolute inset-0" />
      <div className="animate-aurora absolute -top-48 left-[8%] size-[38rem] rounded-full bg-violet-400/30 blur-[130px] dark:bg-violet-600/25" />
      <div className="animate-aurora absolute top-[18%] -right-40 size-[34rem] rounded-full bg-cyan-300/30 blur-[130px] [animation-delay:-8s] dark:bg-cyan-500/15" />
      <div className="animate-aurora absolute -bottom-56 left-[28%] size-[32rem] rounded-full bg-fuchsia-300/25 blur-[130px] [animation-delay:-16s] dark:bg-fuchsia-600/15" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgb(250_250_250/0.6)_100%)] dark:bg-[radial-gradient(ellipse_at_center,transparent_40%,rgb(9_9_11/0.7)_100%)]" />
    </div>
  )
}
