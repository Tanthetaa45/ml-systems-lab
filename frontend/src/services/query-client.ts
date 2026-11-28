/*
 * WHAT THIS FILE IS FOR
 * Creates the ONE TanStack Query cache for the whole app. "Server state" (data the backend owns:
 * papers, experiments, health) lives here, not in component useState: the cache de-duplicates
 * requests, re-fetches stale data, retries failures, and shares results between pages.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   App.tsx wraps everything in <QueryClientProvider client={queryClient}>
 *   -> any component can call useQuery(...) -> results cached here by queryKey.
 *
 * ON THE FRONTEND
 * Invisible, but it is why navigating back to a page shows data instantly (from cache) while it
 * refreshes in the background.
 */
import { QueryClient } from '@tanstack/react-query'

/** One cache for all server state (data the backend owns). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1, // one retry smooths over a blip without hiding a real outage for long
      refetchOnWindowFocus: false, // polling queries opt into their own refetch interval
      staleTime: 5_000, // data younger than 5 s is reused without a new request
    },
  },
})
