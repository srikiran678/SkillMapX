const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:8000/api/v1'

export class ApiError extends Error {
  status: number
  code: string
  details?: unknown

  constructor(message: string, status: number, code = 'api_error', details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const TEST_TOKEN_STORAGE_KEY = 'skillmap_x_access_token'

let tokenProvider: (() => Promise<string | null>) | null = null

export function setAuthTokenProvider(fn: () => Promise<string | null>) {
  tokenProvider = fn
}

export async function getAccessToken(): Promise<string | null> {
  if (tokenProvider) {
    const t = await tokenProvider()
    if (t) return t
  }
  return window.localStorage.getItem(TEST_TOKEN_STORAGE_KEY)
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getAccessToken()
  const headers = new Headers(init.headers)
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const resp = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  })

  if (!resp.ok) {
    let message = `Request failed (${resp.status})`
    let code = 'api_error'
    let details: unknown
    try {
      const json = await resp.json()
      if (json?.error) {
        message = json.error.message || message
        code = json.error.code || code
        details = json.error.details
      } else if (json?.detail) {
        message = typeof json.detail === 'string' ? json.detail : JSON.stringify(json.detail)
      }
    } catch {
      // ignore non-json body
    }
    throw new ApiError(message, resp.status, code, details)
  }

  const contentType = resp.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return (await resp.json()) as T
  }
  return (await resp.text()) as unknown as T
}

export function getApiBaseUrl(): string {
  return API_BASE
}
