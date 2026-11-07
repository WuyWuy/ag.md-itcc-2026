import type { Order } from '@agmd/shared'
import { api, ApiRequestError } from './api'

// How the order store loads, and what a screen may claim from the result. A list with no rows only means "nothing to
// do" after a load that worked, and a missing order only means "not found" after one. Kept free of React and the
// store, so it can be tested on its own.

/** A dropped warehouse Wi-Fi can leave a request hanging for minutes, and a skeleton must not last that long. */
const LOAD_TIMEOUT_MS = 15_000

export type LoadFailure = 'unreachable' | 'server' | 'unreadable'

/** What the store knows about loading. `loaded` stays true once one load has worked, so old data keeps its meaning. */
export type LoadProgress = { loaded: boolean; loadFailure: LoadFailure | null }

/** `failed` and `stale` differ by whether there is something worth keeping on screen. `none` is a real empty answer. */
export type LoadView = 'data' | 'stale' | 'loading' | 'failed' | 'none'

export function loadView(hasData: boolean, { loaded, loadFailure }: LoadProgress): LoadView {
  if (hasData) return loadFailure ? 'stale' : 'data'
  if (loadFailure) return 'failed'
  return loaded ? 'none' : 'loading'
}

export function loadFailureOf(err: unknown): LoadFailure {
  if (!(err instanceof ApiRequestError)) return 'unreadable' // a TypeError from reading a body of the wrong shape
  if (err.code === 'NETWORK') return 'unreachable'
  if (err.status < 400) return 'unreadable'
  // The API always sends a JSON error body. A 5xx without one came from whatever sits in front of it: the Vite proxy
  // answers 502 when the API is not running, and a tunnel has its own codes. lib/api.ts words that case as "HTTP n".
  if (err.status >= 500 && err.message === `HTTP ${err.status}`) return 'unreachable'
  return 'server'
}

type Get = (path: string) => Promise<unknown>

const unreadable = (path: string) => new ApiRequestError(200, 'INTERNAL', `GET ${path} answered with data that is not what the screens read.`)

const isOrder = (body: unknown): body is Order => {
  const o = body as Partial<Order> | null
  return typeof o?.id === 'string' && Array.isArray(o.lines)
}

/** GET /api/orders, then each order in full (the Inbox needs lines and the source message). */
async function fetchOrders(get: Get): Promise<Order[]> {
  const list = await get('/api/orders')
  if (!Array.isArray(list)) throw unreadable('/api/orders')
  const orders = await Promise.all((list as { id: string }[]).map((s) => get(`/api/orders/${s.id}`)))
  if (!orders.every(isOrder)) throw unreadable('/api/orders/:id')
  return orders
}

function timeout(ms: number) {
  let timer: ReturnType<typeof setTimeout>
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiRequestError(0, 'NETWORK', `No answer within ${ms} ms.`)), ms)
  })
  return { expired, clear: () => clearTimeout(timer) }
}

/**
 * One load, as a change to the store. A failure changes nothing but `loadFailure`, so orders already on screen stay
 * there. Nothing here throws.
 */
export async function loadOrders(
  get: Get = (path) => api<unknown>('GET', path),
  timeoutMs = LOAD_TIMEOUT_MS,
): Promise<{ orders: Order[]; loaded: true; loadFailure: null } | { loadFailure: LoadFailure }> {
  const limit = timeout(timeoutMs)
  try {
    const orders = await Promise.race([fetchOrders(get), limit.expired])
    return { orders, loaded: true, loadFailure: null }
  } catch (err) {
    return { loadFailure: loadFailureOf(err) }
  } finally {
    limit.clear()
  }
}

/** Settles when `work` does, but not before `ms` have passed. */
export async function atLeast<T>(work: Promise<T>, ms: number): Promise<T> {
  const [result] = await Promise.all([work, new Promise((resolve) => setTimeout(resolve, ms))])
  return result
}

/**
 * Loads overlap, because the lists poll and a slow one can outlast the next. Each load asks for a ticket when it
 * starts and checks it when it ends. An answer is dropped only once a newer one has been used, so a slow network that
 * never finishes a load before the next one starts still gets its answers.
 */
export function createLoadTickets() {
  let started = 0
  let used = 0
  return () => {
    const ticket = ++started
    return () => {
      if (ticket < used) return false
      used = ticket
      return true
    }
  }
}
