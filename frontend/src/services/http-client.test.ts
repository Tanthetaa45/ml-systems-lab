import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchBackendHealth } from './api/health'
import { ApiError, NetworkError, getJson } from './http-client'

function jsonResponse(body: unknown, status: number, contentType = 'application/json'): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': contentType } })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('getJson', () => {
  it('returns the parsed body on 2xx', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'UP' }, 200)))
    await expect(getJson('/actuator/health')).resolves.toEqual({ status: 'UP' })
  })

  it('turns a problem+json error into an ApiError with its fields', async () => {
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
