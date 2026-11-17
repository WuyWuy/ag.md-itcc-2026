import { useSyncExternalStore } from 'react'
import { mockCountryConfigs, type AuditEvent, type ComplaintVia, type Country, type CountryConfig, type ErpExport, type LoadingPhoto, type Order, type OrderLine, type Role, type ScanResponse } from '@agmd/shared'
import { showToast } from '../components/ui'
import { api, ApiRequestError } from '../lib/api'
import type { PreparedPhoto } from '../lib/loadPhoto'
import type { ManualFields } from '../lib/manualOrder'
import { createLoadTickets, loadOrders, type LoadFailure } from '../lib/ordersLoad'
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

const PERSON_KEY = 'agmd.person'

// A dropped warehouse Wi-Fi can leave a request hanging for minutes. A send that really arrived answers 409 on retry.
const UPLOAD_TIMEOUT_MS = 30_000

// Remembered per device: the phone stays Johan and the laptop stays Anna across reloads.
const savedPerson = (): Person => {
  try {
    return PEOPLE.find((p) => p.name === localStorage.getItem(PERSON_KEY)) ?? PEOPLE[0]!
  } catch {
    return PEOPLE[0]!
  }
}

export type Incoming = { id: string; country: Country; label: string; kind: SourceMessage['kind'] }

/** One short line in 409 INCOMPLETE_ORDER (details.missing, endpoint 12 in docs/api-contract.md). */
export type MissingLine = { lineId: string; lineNo: number; picked: number; ordered: number }

/** The AI could not read a message: the Inbox offers manual entry and keeps the text to copy from. */
export type ManualOffer = { country: Country; label: string; message: string | null }

export type CloseOutcome = { kind: 'closed' } | { kind: 'blocked'; missing: MissingLine[] } | { kind: 'failed' }

type State = {
  orders: DemoOrder[]
  incoming: Incoming[]
  country: Country
  person: Person
  /** Live settings per country; the roadmap defaults until the API answers. */
  configs: CountryConfig[]
  manualOffer: ManualOffer | null
  /** false until a load from the API has worked. Only then can an empty list or a missing order be believed. */
  loaded: boolean
  /** Why the latest load failed, or null. Orders from an earlier load stay in `orders` (see loadView). */
  loadFailure: LoadFailure | null
}

let state: State = {
  orders: [],
  incoming: [],
  country: 'SE',
  person: savedPerson(),
  configs: mockCountryConfigs,
  manualOffer: null,
  loaded: false,
  loadFailure: null,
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

const nextLoad = createLoadTickets()

/** Never rejects. The screens show a failure from the store, because a toast would repeat on every poll of a list. */
async function loadAll() {
  void api<CountryConfig[]>('GET', '/api/country-config')
    .then((configs) => set({ configs }))
    .catch(() => {}) // keeps the last known settings; a real outage shows below when the orders fail
  const stillCurrent = nextLoad()
  const result = await loadOrders()
  if (stillCurrent()) set(result)
}

void loadAll()
// Orders created elsewhere (another browser, PowerShell, webshop) show up when Anna comes back to the tab.
window.addEventListener('focus', () => void loadAll())

export const actions = {
  setCountry: (country: Country) => set({ country }),
  setPerson: (person: Person) => {
    try {
      localStorage.setItem(PERSON_KEY, person.name)
    } catch {
      // storage blocked: the choice lasts for this page only
    }
    set({ person })
  },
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

  /** POST /api/orders/:id/approve. Returns what the ERP connector did, so the screen can say when the ERP was down. */
  async approve(orderId: string): Promise<ErpExport | false> {
    try {
      const res = await api<{ export: ErpExport }>('POST', `/api/orders/${orderId}/approve`, { actor: actor() })
      await reloadOrder(orderId)
      return res.export
    } catch (err) {
      return fail(err, 'Order not approved')
    }
  },

  /** POST /api/orders/:id/export: sends an approved order to the ERP again after its last export failed (D-028). */
  async retryExport(orderId: string): Promise<ErpExport | false> {
    try {
      return await api<ErpExport>('POST', `/api/orders/${orderId}/export`, { actor: actor() })
    } catch (err) {
      return fail(err, 'Not sent to the ERP')
    }
  },

  /** POST /api/orders/:id/complaints: the customer's complaint, saved on the order it is about (D-030). */
  async logComplaint(orderId: string, via: ComplaintVia, text: string) {
    try {
      await api<AuditEvent>('POST', `/api/orders/${orderId}/complaints`, { actor: actor(), via, text })
      return true
    } catch (err) {
      return fail(err, 'Complaint not saved')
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

  /** POST /api/orders/:id/picking/start */
  async startPicking(orderId: string) {
    try {
      await api<Order>('POST', `/api/orders/${orderId}/picking/start`, { actor: actor() })
      await reloadOrder(orderId)
      return true
    } catch (err) {
      return fail(err, 'Picking not started')
    }
  },

  /**
   * POST /api/orders/:id/scans. Throws when the API refuses or cannot be reached, because the Pick screen then has
   * to warn the picker that nothing was counted. Patches the store from the response instead of reloading the
   * order: scans come fast, and the response already holds the new count.
   */
  async scan(orderId: string, code: string) {
    const res = await api<ScanResponse>('POST', `/api/orders/${orderId}/scans`, { code, actor: actor() })
    const counted = res.line
    set({
      orders: state.orders.map((o) =>
        o.id !== orderId
          ? o
          : {
              ...o,
              status: 'PICKING', // the first scan of an APPROVED order starts picking (D-013)
              lines: counted ? o.lines.map((l) => (l.id === counted.id ? counted : l)) : o.lines,
            },
      ),
    })
    return res
  },

  /**
   * POST /api/orders/:id/picking/close, with a written reason when `reason` is given. The API refuses a short order
   * without one (409 INCOMPLETE_ORDER) and keeps that attempt as CLOSE_BLOCKED for the KPI, which is why the screen
   * always sends the request and never decides on its own that the order is short.
   */
  async closePicking(orderId: string, reason?: string): Promise<CloseOutcome> {
    try {
      // An order with nothing to scan (only items without barcode) can be closed without ever being started.
      if (state.orders.find((o) => o.id === orderId)?.status === 'APPROVED') {
        await api<Order>('POST', `/api/orders/${orderId}/picking/start`, { actor: actor() })
      }
      await api<Order>('POST', `/api/orders/${orderId}/picking/close`, {
        actor: actor(),
        ...(reason && { override: { reason } }),
      })
      await reloadOrder(orderId)
      return { kind: 'closed' }
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === 'INCOMPLETE_ORDER') {
        await reloadOrder(orderId).catch(() => {})
        return { kind: 'blocked', missing: (err.details as { missing: MissingLine[] }).missing }
      }
      fail(err, 'Order not closed')
      return { kind: 'failed' }
    }
  },

  /**
   * POST /api/orders/:id/loading/photo. Takes a PreparedPhoto, never the camera's file (see createPhotoFlow).
   * Throws when the API refuses or cannot be reached, because the Load screen has to say what happened to the photo.
   */
  async attachLoadingPhoto(orderId: string, photo: PreparedPhoto) {
    const form = new FormData()
    form.append('file', photo.blob, 'pallet.jpg')
    form.append('actor', JSON.stringify(actor()))
    form.append('facesDetected', String(photo.facesDetected))
    form.append('blurred', String(photo.blurred))
    let res: Response
    try {
      res = await fetch(`/api/orders/${orderId}/loading/photo`, {
        method: 'POST',
        body: form,
        signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS),
      })
    } catch {
      throw new ApiRequestError(0, 'NETWORK', 'Cannot reach the API.')
    }
    if (!res.ok) throw await intakeError(res)
    const saved = (await res.json()) as LoadingPhoto
    await reloadOrder(orderId).catch(() => {}) // the photo is saved either way, and the next reload catches up
    return saved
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
      if (err instanceof ApiRequestError && err.code === 'AI_UNAVAILABLE') {
        set({ manualOffer: { country, label, message: source.kind === 'photo' ? null : source.body } })
      }
    } finally {
      set({ incoming: state.incoming.filter((i) => i.id !== id) })
    }
  },

  dismissManualOffer: () => set({ manualOffer: null }),

  /** POST /api/intake/structured, channel MANUAL. Returns null when it failed (the form keeps what was typed). */
  async manualOrder(fields: ManualFields) {
    const country = state.country
    try {
      const order = await api<Order>('POST', '/api/intake/structured', {
        ...fields,
        country,
        depot: DEPOTS[country],
        channel: 'MANUAL',
        actor: actor(),
      })
      set({ orders: [order, ...state.orders.filter((o) => o.id !== order.id)] })
      return order
    } catch (err) {
      fail(err, 'Order not saved')
      return null
    }
  },
}

async function intakeError(res: Response) {
  const json = await res.json().catch(() => null)
  const e = json?.error
  return new ApiRequestError(res.status, e?.code ?? 'INTERNAL', e?.message ?? `HTTP ${res.status}`, e?.details)
}

export const openDecisions = (o: DemoOrder) =>
  o.lines.filter((l) => l.needsReview).length + o.flags.filter((f) => f !== 'SUSPECTED_INJECTION').length
