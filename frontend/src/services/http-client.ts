/*
 * WHAT THIS FILE IS FOR
 * The ONLY place the app calls fetch(). It sends a request, parses the JSON, and turns failures
 * into two clearly different error types:
 *   ApiError     -> the server answered, but with an error status (404, 409, 503, ...).
 *                   Carries the backend's Problem Details fields (status, title, detail).
 *   NetworkError -> no answer at all (backend down, offline, DNS failure).
 * Pages can then show "Paper not found" vs "Backend unreachable" instead of a generic failure.
 *
 * WHERE IT SITS IN THE WORKFLOW
 *   Page -> useQuery -> services/api/*.ts -> getJson(path) (this file) -> fetch('/api/...')
 *   -> Vite proxy -> Spring Boot. Backend errors come from GlobalExceptionHandler as
 *   application/problem+json, e.g. {"status":404,"title":"Resource not found","detail":"..."}.
 *
 * ON THE FRONTEND
 * Every error message the user will see is built from ApiError.title/detail (Milestone 4 toasts and
 * not-found pages); "Backend: unreachable" on the dashboard comes from a failed request here.
 */

/** RFC 9457 Problem Details, the error body format the backend uses (see docs/api/rest-api.md). */
export interface ProblemDetails {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
}

/** The server answered, but with a non-2xx status. */
export class ApiError extends Error {
  readonly status: number // HTTP status, e.g. 404
  readonly title: string // short summary, e.g. "Resource not found"
  readonly detail: string | undefined // specific message, e.g. "Paper 'nope' not found"
  /** Parsed JSON body, if any (Problem Details or another JSON payload such as a health report). */
  readonly body: unknown

  constructor(status: number, title: string, detail: string | undefined, body: unknown) {
    super(detail ?? title) // Error.message = the most specific text available
    this.name = 'ApiError'
    this.status = status
    this.title = title
    this.detail = detail
    this.body = body
  }
}

/** The request never got an HTTP response (server down, DNS failure, CORS, offline). */
export class NetworkError extends Error {
  constructor(cause: unknown) {
    super('Network request failed', { cause }) // keep the original error for debugging
    this.name = 'NetworkError'
  }
}

// Type guard: lets TypeScript treat `value` as ProblemDetails after this check passes.
function isProblemDetails(value: unknown): value is ProblemDetails {
  return typeof value === 'object' && value !== null
}

// Parse the body as JSON only if the server said it is JSON; never throw from here.
async function readJsonBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('json')) return undefined
  try {
    return await response.json()
  } catch {
    return undefined // body claimed to be JSON but wasn't
  }
}

/** GET (or any method via `init`) a JSON endpoint. Throws `ApiError` or `NetworkError`. */
export async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  // 1. Send the request. fetch only rejects when there is NO response at all.
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: 'application/json, application/problem+json', ...init?.headers },
    })
  } catch (error) {
    throw new NetworkError(error)
  }

  // 2. A response arrived: read its body (JSON or nothing).
  const body = await readJsonBody(response)

  // 3. Non-2xx: build an ApiError, using Problem Details fields when the server sent them.
  if (!response.ok) {
    const isProblem = (response.headers.get('content-type') ?? '').includes('application/problem+json')
    const problem = isProblem && isProblemDetails(body) ? body : undefined
    throw new ApiError(
      response.status,
      problem?.title ?? (response.statusText || `HTTP ${response.status}`),
      problem?.detail,
      body,
    )
  }

  // 4. Success: hand back the parsed JSON, typed as whatever the caller expects (T).
  return body as T
}

/**
 * POST a JSON body (or no body) and read the JSON answer. Same error handling as getJson, which
 * it reuses: this only adds the method, the body and the Content-Type header.
 */
export function postJson<T>(path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method: 'POST' }
  if (body !== undefined) {
    init.body = JSON.stringify(body)
    init.headers = { 'Content-Type': 'application/json' }
  }
  return getJson<T>(path, init)
}

/**
 * One human-readable sentence for any error a request can throw, for inline error messages:
 *   ApiError     -> its detail (plus each invalid field from a 400 validation error)
 *   NetworkError -> "Backend unreachable"
 */
export function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    const body = error.body as { errors?: { field: string; message: string }[] } | undefined
    const fields = body?.errors?.map((e) => `${e.field}: ${e.message}`).join('; ')
    return fields ? `${error.detail ?? error.title} (${fields})` : (error.detail ?? error.title)
  }
  if (error instanceof NetworkError) return 'Backend unreachable. Is Spring Boot running on :8080?'
  return error instanceof Error ? error.message : 'Something went wrong'
}
