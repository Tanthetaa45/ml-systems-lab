/*
 * WHAT THIS FILE IS FOR
 * A React hook that keeps a LogTail up to date: fetches the first page, then, while the run is
 * live and the user hasn't paused, asks for "everything after the cursor" every 2 seconds.
 * One request at a time: the next poll is scheduled only after the previous one finished.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   LogViewer -> useLogTail(id, follow) -> experimentApi.logs(id, cursor) -> LogTail.append
 *
 * ON THE FRONTEND
 *   Makes the Logs tab "follow" a running experiment like `tail -f`.
 */
import { useEffect, useRef, useState } from 'react'

import { experimentApi } from '@/services/api/experiments'

import { LogTail } from './LogTail'

const POLL_MS = 2_000
const PAGE_SIZE = 500 // the backend's maximum page; a full page means "there is more, ask again now"

/**
 * @param follow keep polling (true while the run is live and the user hasn't paused).
 * The buffer survives pause/resume; it resets only when the experiment id changes.
 */
export function useLogTail(experimentId: string, follow: boolean) {
  const [tail, setTail] = useState(LogTail.empty)
  const [error, setError] = useState<Error | null>(null)
  const tailRef = useRef(tail) // the latest tail, readable from inside the polling loop
  const idRef = useRef(experimentId)

  useEffect(() => {
    if (idRef.current !== experimentId) {
      // A different experiment: drop the old buffer.
      idRef.current = experimentId
      tailRef.current = LogTail.empty()
      setTail(tailRef.current)
    }

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    const poll = async () => {
      try {
        for (;;) {
          const page = await experimentApi.logs(experimentId, tailRef.current.cursor, undefined, PAGE_SIZE)
          if (cancelled) return
          tailRef.current = tailRef.current.append(page)
          setTail(tailRef.current)
          setError(null)
          if (page.items.length < PAGE_SIZE) break // caught up
        }
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught : new Error(String(caught)))
      }
      if (!cancelled && follow) timer = setTimeout(() => void poll(), POLL_MS)
    }

    void poll()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [experimentId, follow])

  return { tail, error }
}
