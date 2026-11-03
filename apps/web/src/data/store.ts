import { useSyncExternalStore } from 'react'
import type { Country, Role } from '@agmd/shared'
import { DEPOTS, demoDraftLines, productBySku, seedOrders, type DemoOrder, type LineHuman, type SourceMessage } from './demo'

// In-memory stand-in for the API. Each action mirrors one endpoint in @agmd/shared's ENDPOINTS,
// so swapping to fetch() later changes this file only.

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
}

let state: State = {
  orders: seedOrders(),
  incoming: [],
  country: 'SE',
  person: PEOPLE[0]!,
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

const now = () => new Date().toISOString()

const patchOrder = (id: string, fn: (o: DemoOrder) => DemoOrder) =>
  set({ orders: state.orders.map((o) => (o.id === id ? { ...fn(o), updatedAt: now() } : o)) })

export const actions = {
  setCountry: (country: Country) => set({ country }),
  setPerson: (person: Person) => set({ person }),

  /** PATCH /api/orders/:id/lines/:lineId */
  resolveLine(orderId: string, lineId: string, change: { sku?: string | null; qty?: number | null }) {
    patchOrder(orderId, (o) => ({
      ...o,
      lines: o.lines.map((l) => {
        if (l.id !== lineId) return l
        const sku = change.sku !== undefined ? change.sku : (l.product?.sku ?? null)
        const qty = change.qty !== undefined ? change.qty : l.qty
        const product = productBySku(sku)
        const human: LineHuman = { sku, qty, unit: product?.unit ?? l.unit, by: state.person.name, at: now() }
        const flags = product && qty ? [] : l.flags
        return { ...l, product, qty, unit: product?.unit ?? l.unit, humanValue: human, flags, needsReview: flags.length > 0 }
      }),
    }))
  },

  setDelivery(orderId: string, change: { date?: string; address?: string }) {
    patchOrder(orderId, (o) => ({
      ...o,
      deliveryDate: change.date ?? o.deliveryDate,
      deliveryAddress: change.address ?? o.deliveryAddress,
      flags: o.flags.filter(
        (f) =>
          !(f === 'MISSING_DELIVERY_DATE' && change.date) && !(f === 'MISSING_DELIVERY_ADDRESS' && change.address),
      ),
    }))
  },

  /** POST /api/orders/:id/approve */
  approve: (orderId: string) => patchOrder(orderId, (o) => ({ ...o, status: 'APPROVED' })),

  /** POST /api/orders/:id/reject */
  reject: (orderId: string, reason: string) =>
    patchOrder(orderId, (o) => ({ ...o, status: 'REJECTED', rejectReason: reason })),

  /** POST /api/intake/image or /api/intake/text. The demo waits, then drafts sample lines. */
  intake(source: Exclude<SourceMessage, { kind: 'structured' }>, label: string) {
    const id = `ord_${Date.now().toString().slice(-6)}`
    const country = state.country
    set({ incoming: [{ id, country, label, kind: source.kind }, ...state.incoming] })
    window.setTimeout(() => {
      const order: DemoOrder = {
        id,
        country,
        depot: DEPOTS[country],
        channel: source.kind === 'photo' ? 'IMAGE' : 'TEXT',
        status: 'DRAFT',
        customerRef: null,
        deliveryDate: null,
        deliveryAddress: null,
        sourceFileUrl: source.kind === 'photo' ? source.url : null,
        rejectReason: null,
        flags: ['MISSING_DELIVERY_DATE'],
        createdAt: now(),
        updatedAt: now(),
        source,
        ai: { promptVersion: 'cp1-extract@v1', model: 'demo (no AI connected)', latencyMs: 2400, inputHash: 'demo', replayed: false },
        lines: demoDraftLines(),
      }
      set({ incoming: state.incoming.filter((i) => i.id !== id), orders: [order, ...state.orders] })
    }, 2400)
    return id
  },
}

export const openDecisions = (o: DemoOrder) =>
  o.lines.filter((l) => l.needsReview).length + o.flags.filter((f) => f !== 'SUSPECTED_INJECTION').length
