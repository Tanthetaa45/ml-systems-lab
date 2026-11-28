/*
 * WHAT THIS FILE IS FOR
 * Shared button / link-button styles so every action looks the same:
 *   primary -> gradient fill with glow     secondary -> glass     ghost -> text only
 * buttonClasses() returns the class string, so it can style <button>, <Link> and <a> alike.
 *
 * ON THE FRONTEND
 *   "Browse papers", "Read paper", "Retry", "New experiment", ...
 */
import { cva, type VariantProps } from 'class-variance-authority'

export const buttonClasses = cva(
  'inline-flex items-center justify-center gap-2 rounded-xl text-sm font-medium transition-all duration-200 select-none disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]',
  {
    variants: {
      variant: {
        primary:
          'bg-linear-to-r from-violet-600 via-fuchsia-600 to-violet-600 bg-[length:200%_100%] text-white shadow-lg shadow-violet-600/25 hover:bg-[position:100%_0] hover:shadow-violet-600/40',
        secondary: 'glass text-zinc-800 hover:border-violet-500/30 hover:text-zinc-950 dark:text-zinc-200 dark:hover:text-white',
        ghost: 'text-zinc-600 hover:bg-zinc-900/5 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-white/5 dark:hover:text-white',
      },
      size: {
        sm: 'h-8 px-3',
        md: 'h-10 px-4',
        lg: 'h-11 px-5 text-[15px]',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
)

export type ButtonVariants = VariantProps<typeof buttonClasses>
