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
  readonly status: number
  readonly title: string
  readonly detail: string | undefined
  /** Parsed JSON body, if any (Problem Details or another JSON payload such as a health report). */
  readonly body: unknown

  constructor(status: number, title: string, detail: string | undefined, body: unknown) {
    super(detail ?? title)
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
    super('Network request failed', { cause })
    this.name = 'NetworkError'
  }
}

function isProblemDetails(value: unknown): value is ProblemDetails {
  return typeof value === 'object' && value !== null
}

async function readJsonBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? ''
  if (!contentType.includes('json')) return undefined
  try {
    return await response.json()
  } catch {
    return undefined
  }
}

/** GET (or any method via `init`) a JSON endpoint. Throws `ApiError` or `NetworkError`. */
export async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, {
      ...init,
      headers: { Accept: 'application/json, application/problem+json', ...init?.headers },
    })
  } catch (error) {
    throw new NetworkError(error)
  }

  const body = await readJsonBody(response)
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
  return body as T
}
