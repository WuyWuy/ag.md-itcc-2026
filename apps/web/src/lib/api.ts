import type { ApiError, ApiErrorCode } from '@agmd/shared'

// Thin fetch wrapper for the backend. Paths are relative ("/api/..."): in dev, Vite proxies them to
// http://localhost:4000 (see vite.config.ts), so the browser never needs the API's address.

export class ApiRequestError extends Error {
  status: number
  code: ApiErrorCode | 'NETWORK'
  details?: unknown

  constructor(status: number, code: ApiErrorCode | 'NETWORK', message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export async function api<T>(method: 'GET' | 'POST' | 'PATCH' | 'PUT', path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiRequestError(0, 'NETWORK', 'Cannot reach the API. Is `npm run dev:api` running?')
  }
  const json = await res.json().catch(() => null)
  if (!res.ok) {
    const err = (json as ApiError | null)?.error
    throw new ApiRequestError(res.status, err?.code ?? 'INTERNAL', err?.message ?? `HTTP ${res.status}`, err?.details)
  }
  return json as T
}
