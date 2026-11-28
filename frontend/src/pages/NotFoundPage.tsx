/*
 * WHAT THIS FILE IS FOR
 * Shown for any URL that matches no route (the '*' catch-all in router.tsx). This is the
 * FRONTEND's 404; a backend 404 (unknown paper) is shown by the page that asked for it.
 */
import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router'

import { buttonClasses } from '@/components/common/button'
import { GlassCard } from '@/components/common/GlassCard'

export function NotFoundPage() {
  return (
    <GlassCard className="relative overflow-hidden py-20 text-center">
      <div aria-hidden className="absolute top-0 left-1/2 size-80 -translate-x-1/2 rounded-full bg-violet-500/20 blur-3xl" />
      <Compass className="relative mx-auto size-10 text-violet-500" aria-hidden />
      <p className="text-gradient relative mt-6 text-7xl font-bold tracking-tighter sm:text-8xl">404</p>
      <h1 className="relative mt-4 text-2xl font-semibold tracking-tight">Page not found</h1>
      <p className="relative mx-auto mt-2 max-w-sm text-zinc-600 dark:text-zinc-400">
        This page drifted out of the lab. Try the command palette, or head back home.
      </p>
      <Link to="/" className={buttonClasses({ variant: 'primary', className: 'relative mt-8' })}>
        <ArrowLeft className="size-4" aria-hidden />
        Back to dashboard
      </Link>
    </GlassCard>
  )
}
