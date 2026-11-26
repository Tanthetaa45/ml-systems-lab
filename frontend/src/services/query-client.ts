import { QueryClient } from '@tanstack/react-query'

/** One cache for all server state (data the backend owns). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1, // one retry smooths over a blip without hiding a real outage for long
      refetchOnWindowFocus: false, // polling queries opt into their own refetch interval
      staleTime: 5_000,
    },
  },
})
