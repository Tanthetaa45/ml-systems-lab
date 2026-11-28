/*
 * WHAT THIS FILE IS FOR
 * A tiny helper for building CSS class strings:
 *   cn('px-2 py-1', isActive && 'bg-neutral-100', 'px-4')  ->  'py-1 bg-neutral-100 px-4'
 *   - clsx joins the arguments and drops false/undefined ones (conditional classes),
 *   - twMerge resolves conflicting Tailwind classes so the LAST one wins (px-4 beats px-2).
 * shadcn/ui components (added later) expect it at this path (see components.json).
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Used by AppShell (active nav link) and DashboardPage (badge colour by tone).
 *
 * ON THE FRONTEND
 * Not visible itself; it decides which styles an element gets.
 */
import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

/** Join class names conditionally, letting later Tailwind classes override earlier conflicting ones. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
