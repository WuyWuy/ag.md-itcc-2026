import { useSyncExternalStore } from 'react'
import type { Country, Order, OrderLine, OrderSummary, Role } from '@agmd/shared'
import { showToast } from '../components/ui'
import { api, ApiRequestError } from '../lib/api'
import { DEPOTS, type DemoOrder, type SourceMessage } from './demo'

// App state backed by the real API (apps/api). Each action calls one endpoint in @agmd/shared's ENDPOINTS,
// then reloads the order it changed so the screen shows exactly what the backend saved.

export type Person = { name: string; role: Role }

export const PEOPLE: Person[] = [
  { name: 'Anna', role: 'ORDER_DESK' },
  { name: 'Johan', role: 'PICKER' },
  { name: 'Lars', role: 'LOADER' },
  { name: 'Maria', role: 'SUPERVISOR' },
]

export type Incoming = { id: string; country: Country; label: string; kind: SourceMessage['kind'] }

type State = {
  orders: DemoOrder[]
  incoming: Incoming[]
  country: Country
  person: Person
  /** false until the first load from the API finished (Review shows nothing instead of "not found"). */
  loaded: boolean
}

let state: State = {
  orders: [],
  incoming: [],
  country: 'SE',
  person: PEOPLE[0]!,
  loaded: false,
}

const listeners = new Set<() => void>()
const set = (next: Partial<State>) => {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useStore = () => useSyncExternalStore(subscribe, () => state)

const actor = () => state.person

/** Shows the API's error message; returns false so callers can stop (e.g. not navigate away). */
function fail(err: unknown, what: string): false {
  const detail = err instanceof ApiRequestError ? err.message : String(err)
  showToast(what, detail, 'rejected')
  return false
}

/** Replaces one order in the list with the latest version from the API (or adds it). */
async function reloadOrder(id: string) {
  const fresh = await api<Order>('GET', `/api/orders/${id}`)
  const exists = state.orders.some((o) => o.id === id)
  set({ orders: exists ? state.orders.map((o) => (o.id === id ? fresh : o)) : [fresh, ...state.orders] })
}

/** GET /api/orders, then each order in full (the Inbox needs lines and the source message). */
async function loadAll() {
  try {
    const list = await api<OrderSummary[]>('GET', '/api/orders')
    const orders = await Promise.all(list.map((s) => api<Order>('GET', `/api/orders/${s.id}`)))
    set({ orders, loaded: true })
  } catch (err) {
    set({ loaded: true })
    fail(err, 'Could not load orders')
  }
}

void loadAll()
// Orders created elsewhere (another browser, PowerShell, webshop) show up when Anna comes back to the tab.
window.addEventListener('focus', () => void loadAll())

export const actions = {
  setCountry: (country: Country) => set({ country }),
  setPerson: (person: Person) => set({ person }),
  reload: loadAll,

  /** PATCH /api/orders/:id/lines/:lineId */
  async resolveLine(orderId: string, lineId: string, change: { sku?: string | null; qty?: number | null }) {
    try {
      await api<OrderLine>('PATCH', `/api/orders/${orderId}/lines/${lineId}`, { ...change, actor: actor() })
      await reloadOrder(orderId)
      return true
    } catch (err) {
      return fail(err, 'Line not saved')
    }
  },

  /** PATCH /api/orders/:id */
  async setDelivery(
    orderId: string,
    change: { date?: string; address?: string; timeFrom?: string | null; timeTo?: string | null },
  ) {
    try {
      const body = {
        ...(change.date !== undefined && { deliveryDate: change.date || null }),
        ...(change.timeFrom !== undefined && { deliveryTimeFrom: change.timeFrom || null }),
        ...(change.timeTo !== undefined && { deliveryTimeTo: change.timeTo || null }),
        ...(change.address !== undefined && { deliveryAddress: change.address.trim() || null }),
        actor: actor(),
      }
      await api<Order>('PATCH', `/api/orders/${orderId}`, body)
      await reloadOrder(orderId)
      return true
    } catch (err) {
      return fail(err, 'Delivery not saved')
    }
  },

  /** POST /api/orders/:id/approve */
  async approve(orderId: string) {
    try {
      await api<unknown>('POST', `/api/orders/${orderId}/approve`, { actor: actor() })
      await reloadOrder(orderId)
      return true
    } catch (err) {
      return fail(err, 'Order not approved')
    }
  },

  /** POST /api/orders/:id/reject */
  async reject(orderId: string, reason: string) {
    try {
      await api<Order>('POST', `/api/orders/${orderId}/reject`, { actor: actor(), reason })
      await reloadOrder(orderId)
      return true
    } catch (err) {
      return fail(err, 'Order not rejected')
    }
  },

  /** POST /api/intake/text (SMS/email text) or /api/intake/image (photo). Needs the AI pipeline in the API. */
  async intake(source: Exclude<SourceMessage, { kind: 'structured' }>, label: string, file?: File) {
    const id = `incoming_${Date.now()}`
    const country = state.country
    set({ incoming: [{ id, country, label, kind: source.kind }, ...state.incoming] })
    try {
      let order: Order
      if (source.kind === 'photo') {
        if (!file) throw new Error('No image file')
        const form = new FormData()
        form.append('file', file)
        form.append('country', country)
        form.append('depot', DEPOTS[country])
        form.append('actor', JSON.stringify(actor()))
        const res = await fetch('/api/intake/image', { method: 'POST', body: form })
        if (!res.ok) throw await intakeError(res)
        order = (await res.json()) as Order
      } else {
        order = await api<Order>('POST', '/api/intake/text', {
          country,
          depot: DEPOTS[country],
          text: source.body,
          actor: actor(),
          // An email keeps its subject so the order shows as Email; the sender is read from the message by the AI.
          ...(source.kind === 'email' && { subject: source.subject }),
        })
      }
      set({ orders: [order, ...state.orders.filter((o) => o.id !== order.id)] })
    } catch (err) {
      fail(err, 'Order not read')
    } finally {
      set({ incoming: state.incoming.filter((i) => i.id !== id) })
    }
  },
}

async function intakeError(res: Response) {
  const json = await res.json().catch(() => null)
  const e = json?.error
  return new ApiRequestError(res.status, e?.code ?? 'INTERNAL', e?.message ?? `HTTP ${res.status}`)
}

export const openDecisions = (o: DemoOrder) =>
  o.lines.filter((l) => l.needsReview).length + o.flags.filter((f) => f !== 'SUSPECTED_INJECTION').length
