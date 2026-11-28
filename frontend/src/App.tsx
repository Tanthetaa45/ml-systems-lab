/*
 * WHAT THIS FILE IS FOR
 * The top-level component: it wraps the whole app in the providers everything else needs.
 *   ThemeProvider       -> light / dark / system theme (theme/ThemeProvider.tsx)
 *   QueryClientProvider -> the server-state cache (query-client.ts) used by useQuery
 *   RouterProvider      -> draws the page that matches the current URL (router.tsx)
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   index.html <div id="root"> -> main.tsx renders <App/> -> providers -> AppShell -> page.
 */
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router/dom' // the DOM (browser) version of the provider

import { router } from '@/router'
import { queryClient } from '@/services/query-client'
import { ThemeProvider } from '@/theme/ThemeProvider'

/** Top-level providers: theme, then the server-state cache, then the router. */
export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>
  )
}
