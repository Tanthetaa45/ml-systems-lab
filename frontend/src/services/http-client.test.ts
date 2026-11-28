/*
 * WHAT THIS FILE IS FOR
 * Checks how http-client.ts and services/api/health.ts react to each kind of server answer:
 *   2xx JSON                 -> parsed body returned
 *   problem+json error (404) -> ApiError with status/title/detail
 *   no response at all       -> NetworkError
 *   503 with a health body   -> treated as a "DOWN" report, not an error
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   npm test / CI -> Vitest. fetch is replaced by a fake (vi.stubGlobal) returning canned
 *   responses, so no backend is needed.
 *
 * ON THE FRONTEND
 * Nothing: test only. It protects the error messages and the dashboard indicator.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchBackendHealth } from './api/health'
import { ApiError, NetworkError, getJson } from './http-client'

// Builds a fake fetch Response with a JSON body, a status and a content-type.
function jsonResponse(body: unknown, status: number, contentType = 'application/json'): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } })
}

// Restore the real fetch after each test.
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getJson', () => {
  it('returns the parsed body on 2xx', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'UP' }, 200)))
    await expect(getJson('/actuator/health')).resolves.toEqual({ status: 'UP' })
  })

  it('turns a problem+json error into an ApiError with its fields', async () => {
    // Same shape GlobalExceptionHandler produces on the backend.
    const problem = { title: 'Not Found', status: 404, detail: 'Experiment 42 does not exist' }
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(problem, 404, 'application/problem+json')),
    )

    const error: unknown = await getJson('/api/v1/experiments/42').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 404,
      title: 'Not Found',
      detail: 'Experiment 42 does not exist',
    })
  })

  it('throws NetworkError when fetch itself rejects', async () => {
    // fetch rejects only when no response arrives (server down, offline).
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(getJson('/actuator/health')).rejects.toBeInstanceOf(NetworkError)
  })
})

describe('fetchBackendHealth', () => {
  it('treats a 503 health body as a DOWN report rather than an error', async () => {
    const body = { status: 'DOWN', components: { db: { status: 'DOWN' } } }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(body, 503)))
    await expect(fetchBackendHealth()).resolves.toEqual(body)
  })
})
