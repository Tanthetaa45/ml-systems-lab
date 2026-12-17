/*
 * WHAT THIS FILE IS FOR
 * Shared class names for form controls, so every input, select and textarea in the app has the
 * same height, border, focus ring and disabled look. Plain strings: no component needed.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   NewExperimentPage / SchemaFieldInput / ExperimentsPage filters -> className={inputClasses}
 *
 * ON THE FRONTEND
 *   Every text box and dropdown in the New experiment form and the list filters.
 */
export const inputClasses =
  'h-8 w-full rounded-md border border-line bg-surface px-2.5 text-[13px] text-fg placeholder:text-fg-muted/70 ' +
  'outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/20 disabled:opacity-50 ' +
  'aria-[invalid=true]:border-rose-500'

export const labelClasses = 'text-[12px] font-medium text-fg'

export const hintClasses = 'text-[12px] text-fg-muted'

export const errorClasses = 'text-[12px] text-rose-600 dark:text-rose-400'
