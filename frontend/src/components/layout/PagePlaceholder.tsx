interface PagePlaceholderProps {
  title: string
  milestone: string
}

/** Temporary body for routes whose real content arrives in a later milestone. */
export function PagePlaceholder({ title, milestone }: PagePlaceholderProps) {
  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-neutral-500">Coming in {milestone}.</p>
    </section>
  )
}
