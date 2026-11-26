import { useQuery } from '@tanstack/react-query'

import { fetchBackendHealth, healthKeys } from '@/services/api/health'
import type { HealthResponse } from '@/types/api'
import { cn } from '@/utils/cn'

const POLL_INTERVAL_MS = 5_000

type Indicator = { label: string; tone: 'ok' | 'bad' | 'muted' }

function describe(isPending: boolean, data: HealthResponse | undefined): Indicator {
  if (data) {
    return data.status === 'UP'
      ? { label: 'Backend: UP', tone: 'ok' }
      : { label: `Backend: ${data.status}`, tone: 'bad' }
  }
  if (isPending) return { label: 'Backend: checking…', tone: 'muted' }
  return { label: 'Backend: unreachable', tone: 'bad' }
}

const TONE_CLASSES: Record<Indicator['tone'], string> = {
  ok: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  bad: 'bg-red-50 text-red-700 ring-red-200',
  muted: 'bg-neutral-100 text-neutral-600 ring-neutral-200',
}

export function DashboardPage() {
  const { data, isPending, isError } = useQuery({
    queryKey: healthKeys.backend,
    queryFn: fetchBackendHealth,
    refetchInterval: POLL_INTERVAL_MS,
    retry: false, // a failed poll should show "unreachable" now; the next poll is the retry
  })

  // On error TanStack keeps the last good `data`; drop it so a dead backend isn't shown as UP.
  const indicator = describe(isPending, isError ? undefined : data)
  const components = isError ? undefined : data?.components

  return (
    <section>
      <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
      <div
        role="status"
        className={cn(
          'mt-6 inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ring-1',
          TONE_CLASSES[indicator.tone],
        )}
      >
        {indicator.label}
      </div>
      {components && (
        <ul className="mt-4 space-y-1 text-sm text-neutral-600">
          {Object.entries(components).map(([name, component]) => (
            <li key={name}>
              <span className="font-mono">{name}</span>: {component.status}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
