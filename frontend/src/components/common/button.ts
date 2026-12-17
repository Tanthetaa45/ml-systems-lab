/*
 * WHAT THIS FILE IS FOR
 * The one button style for the whole app, as a class-name generator (cva): pick a variant and a
 * size, get Tailwind classes. Works on <button>, <Link> and <a> alike.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   any component -> buttonClasses({ variant, size }) -> className on the element.
 *
 * ON THE FRONTEND
 *   Primary = solid dark (light theme) / light (dark theme) button for the main action of a page;
 *   secondary = bordered; ghost = text-only; danger = for Cancel run.
 */
import { cva, type VariantProps } from 'class-variance-authority'

export const buttonClasses = cva(
  'inline-flex items-center justify-center gap-1.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 select-none disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary: 'bg-fg text-bg hover:bg-fg/85', // inverted colours: the strongest emphasis without a brand colour
        secondary: 'border border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-hover',
        ghost: 'text-fg-muted hover:bg-surface-hover hover:text-fg',
        danger: 'border border-rose-500/30 bg-surface text-rose-600 hover:bg-rose-500/10 dark:text-rose-400',
      },
      size: {
        sm: 'h-7 px-2.5',
        md: 'h-8 px-3',
        lg: 'h-9 px-4',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export type ButtonVariants = VariantProps<typeof buttonClasses>
