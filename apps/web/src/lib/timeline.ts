import {
  Checkpoint,
  ComplaintVia,
  ConnectorType,
  OrderChannel,
  OrderStatus,
  ScanResult,
  type AuditEvent,
  type Role,
} from '@agmd/shared'

// Turns raw audit events (GET /api/orders/:id/timeline) into what the Timeline screen shows.
// No React and no UI text here, so all of it runs in a unit test. The screen turns the result into words.
//
// `payload` is `unknown` in the contract and the API has changed its shape before. Every reader below returns null
// for a field that is missing or has the wrong type, so one odd event shows less detail instead of breaking the screen.

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown) => (typeof v === 'string' && v.trim() !== '' ? v : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const bool = (v: unknown) => (typeof v === 'boolean' ? v : null)
const record = (v: unknown) => (isRecord(v) ? v : {})

/** Files come from this API (/files/...). Anything else in a payload is not used as an image address. */
const localPath = (v: unknown) => {
  const s = str(v)
  return s && s.startsWith('/') && !s.startsWith('//') ? s : null
}

const connector = (v: unknown) => {
  const parsed = ConnectorType.safeParse(v)
  return parsed.success ? parsed.data : null
}

/** One line a close was short on. The API sends { lineId, lineNo, picked, ordered }. */
export type ShortLine = { lineId: string | null; lineNo: number | null; picked: number | null; ordered: number | null }

const shortLines = (v: unknown): ShortLine[] =>
  (Array.isArray(v) ? v : [])
    .filter(isRecord)
    .map((m) => ({ lineId: str(m.lineId), lineNo: num(m.lineNo), picked: num(m.picked), ordered: num(m.ordered) }))
    .filter((m) => m.lineId !== null || m.lineNo !== null)

export type Change<T> = { from: T | null; to: T | null }
const change = <T>(from: T | null, to: T | null): Change<T> | null => (from === to ? null : { from, to })

export type OrderField = 'customer' | 'date' | 'time' | 'address'

const ORDER_FIELDS: [OrderField, string[]][] = [
  ['customer', ['customerRef']],
  ['date', ['deliveryDate']],
  ['time', ['deliveryTimeFrom', 'deliveryTimeTo']],
  ['address', ['deliveryAddress']],
]

/** A closed union on `type`, so the screen has to handle every kind of event or it does not compile. */
export type EventDetail =
  | { type: 'ORDER_CREATED'; channel: OrderChannel | null; lineCount: number | null }
  | {
      type: 'AI_EXTRACTED'
      model: string | null
      promptVersion: string | null
      latencyMs: number | null
      replayed: boolean
      lines: number | null
      needsReview: number | null
    }
  | { type: 'LINE_EDITED'; lineNo: number | null; qty: Change<number> | null; sku: Change<string> | null }
  | { type: 'ORDER_EDITED'; changed: OrderField[] }
  | { type: 'ORDER_APPROVED'; auto: boolean; reason: string | null; needsReviewLines: number | null }
  | { type: 'ORDER_REJECTED'; reason: string | null }
  | { type: 'ERP_EXPORTED'; connector: ConnectorType | null; simulated: boolean; reference: string | null; lineCount: number | null; retry: boolean }
  | { type: 'ERP_EXPORT_FAILED'; connector: ConnectorType | null; simulated: boolean; error: string | null; retry: boolean }
  | { type: 'PICKING_STARTED'; auto: boolean }
  | {
      type: 'ITEM_SCANNED'
      result: ScanResult | null
      code: string | null
      product: string | null
      lineNo: number | null
      picked: number | null
      ordered: number | null
    }
  | { type: 'CLOSE_BLOCKED'; missing: ShortLine[] }
  | { type: 'OVERRIDE'; reason: string | null; missing: ShortLine[] }
  | { type: 'PICKING_CLOSED'; overridden: boolean | null; picked: number | null; ordered: number | null }
  | { type: 'LOAD_BLOCKED'; status: OrderStatus | null }
  | { type: 'PHOTO_ATTACHED'; url: string | null; blurred: boolean | null; facesDetected: number | null }
  | { type: 'COUNTRY_CONFIG_CHANGED' }
  | { type: 'COMPLAINT_RECEIVED'; via: ComplaintVia | null; text: string | null }

export function describeEvent(event: Pick<AuditEvent, 'type' | 'payload'>): EventDetail {
  const p = record(event.payload)
  switch (event.type) {
    case 'ORDER_CREATED': {
      const channel = OrderChannel.safeParse(p.channel)
      return { type: event.type, channel: channel.success ? channel.data : null, lineCount: num(p.lineCount) }
    }
    case 'AI_EXTRACTED':
      return {
        type: event.type,
        model: str(p.model),
        promptVersion: str(p.promptVersion),
        latencyMs: num(p.latencyMs),
        replayed: p.replayed === true,
        lines: num(p.lines),
        needsReview: num(p.needsReview),
      }
    case 'LINE_EDITED': {
      const before = record(p.before)
      const after = record(p.after)
      return {
        type: event.type,
        lineNo: num(p.lineNo),
        qty: change(num(before.qty), num(after.qty)),
        sku: change(str(before.sku), str(after.sku)),
      }
    }
    case 'ORDER_EDITED': {
      const before = record(p.before)
      const after = record(p.after)
      return {
        type: event.type,
        changed: ORDER_FIELDS.filter(([, keys]) => keys.some((k) => (before[k] ?? null) !== (after[k] ?? null))).map(([field]) => field),
      }
    }
    case 'ORDER_APPROVED':
      return { type: event.type, auto: p.auto === true, reason: str(p.reason), needsReviewLines: num(p.needsReviewLines) }
    case 'ORDER_REJECTED':
      return { type: event.type, reason: str(p.reason) }
    // Every connector in the MVP is simulated, so a payload that does not say otherwise still gets the label.
    case 'ERP_EXPORTED':
      return {
        type: event.type,
        connector: connector(p.connector),
        simulated: p.simulated !== false,
        reference: str(p.reference),
        lineCount: num(p.lineCount),
        retry: p.retry === true,
      }
    case 'ERP_EXPORT_FAILED':
      return { type: event.type, connector: connector(p.connector), simulated: p.simulated !== false, error: str(p.error), retry: p.retry === true }
    case 'PICKING_STARTED':
      return { type: event.type, auto: p.auto === true }
    case 'ITEM_SCANNED': {
      const result = ScanResult.safeParse(p.result)
      return {
        type: event.type,
        result: result.success ? result.data : null,
        code: str(p.code),
        product: str(p.product),
        lineNo: num(p.lineNo),
        picked: num(p.picked),
        ordered: num(p.ordered),
      }
    }
    case 'CLOSE_BLOCKED':
      return { type: event.type, missing: shortLines(p.missing) }
    case 'OVERRIDE':
      return { type: event.type, reason: str(p.reason), missing: shortLines(p.missing) }
    case 'PICKING_CLOSED':
      return { type: event.type, overridden: bool(p.overridden), picked: num(p.picked), ordered: num(p.ordered) }
    case 'LOAD_BLOCKED': {
      const status = OrderStatus.safeParse(p.status)
      return { type: event.type, status: status.success ? status.data : null }
    }
    case 'PHOTO_ATTACHED':
      return { type: event.type, url: localPath(p.url), blurred: bool(p.blurred), facesDetected: num(p.facesDetected) }
    case 'COUNTRY_CONFIG_CHANGED':
      return { type: event.type }
    case 'COMPLAINT_RECEIVED': {
      const via = ComplaintVia.safeParse(p.via)
      return { type: event.type, via: via.success ? via.data : null, text: str(p.text) }
    }
  }
}

export type Complaint = { id: string; at: string; actor: string; actorRole: Role | null; via: ComplaintVia | null; text: string | null }

/** Complaints about this order, newest first (D-030). The screen puts them above everything else. */
export function complaintsOf(events: AuditEvent[]): Complaint[] {
  return events
    .filter((e) => e.type === 'COMPLAINT_RECEIVED')
    .map((e) => {
      const d = describeEvent(e) as Extract<EventDetail, { type: 'COMPLAINT_RECEIVED' }>
      return { id: e.id, at: e.createdAt, actor: e.actor, actorRole: e.actorRole, via: d.via, text: d.text }
    })
    .reverse()
}

/** Lines a person really changed: first value against last, each line once. A line only confirmed does not count. */
function correctedLines(events: AuditEvent[]) {
  const value = (v: unknown) => {
    const { sku, qty, unit } = record(v)
    return JSON.stringify([sku ?? null, qty ?? null, unit ?? null])
  }
  const lines = new Map<unknown, { first: string; last: string }>()
  for (const e of events) {
    if (e.type !== 'LINE_EDITED') continue
    const p = record(e.payload)
    const line = lines.get(p.lineNo)
    if (line) line.last = value(p.after)
    else lines.set(p.lineNo, { first: value(p.before), last: value(p.after) })
  }
  return [...lines.values()].filter((l) => l.first !== l.last).length
}

/**
 * The failed export when the order's last ERP event is a failure, else null (D-028). While it is set, the order is
 * approved but not in the ERP, and POST /api/orders/:id/export may send it again.
 */
export function failedErpExport(events: AuditEvent[]): { connector: ConnectorType | null; error: string | null } | null {
  const last = events.findLast((e) => e.type === 'ERP_EXPORTED' || e.type === 'ERP_EXPORT_FAILED')
  if (!last) return null
  const d = describeEvent(last)
  return d.type === 'ERP_EXPORT_FAILED' ? { connector: d.connector, error: d.error } : null
}

/**
 * Errors stopped on one order, by the same definitions as GET /api/kpi (D-019), so the orders of a country add up to
 * its KPI number: corrected lines, a rejection, refused scans, and one for a blocked close or load however often it
 * was retried.
 */
export function countBlocked(events: AuditEvent[]) {
  const has = (type: AuditEvent['type']) => events.some((e) => e.type === type)
  const refusedScans = events.filter((e) => {
    const d = describeEvent(e)
    return d.type === 'ITEM_SCANNED' && d.result !== null && d.result !== 'OK'
  }).length
  return (
    correctedLines(events) +
    events.filter((e) => e.type === 'ORDER_REJECTED').length +
    refusedScans +
    Number(has('CLOSE_BLOCKED')) +
    Number(has('LOAD_BLOCKED'))
  )
}

type RowBase = { id: string; at: string; actor: string; actorRole: Role | null }
export type EventRow = RowBase & { kind: 'event'; detail: EventDetail }
export type ScanCountRow = RowBase & { kind: 'scans'; until: string; count: number }
export type TimelineRow = EventRow | ScanCountRow

/**
 * An order of 200 bags has 200 good scans, and nobody reads those one by one. All good scans by one person become one
 * count row, placed where that person's first good scan was. Everything else stays its own row in time order, including
 * a scan whose result cannot be read, because only a scan that says OK may disappear into the count.
 */
export function collapseScans(events: AuditEvent[]): TimelineRow[] {
  const rows: TimelineRow[] = []
  const counts = new Map<string, ScanCountRow>()
  for (const e of events) {
    const base: RowBase = { id: e.id, at: e.createdAt, actor: e.actor, actorRole: e.actorRole }
    const detail = describeEvent(e)
    if (detail.type !== 'ITEM_SCANNED' || detail.result !== 'OK') {
      rows.push({ ...base, kind: 'event', detail })
      continue
    }
    const count = counts.get(e.actor)
    if (count) {
      count.count += 1
      count.until = e.createdAt
    } else {
      const row: ScanCountRow = { ...base, kind: 'scans', until: e.createdAt, count: 1 }
      counts.set(e.actor, row)
      rows.push(row)
    }
  }
  return rows
}

/**
 * A checkpoint is shown when the country runs it or when it holds data. A checkpoint that is off and empty stays out
 * of sight, so Denmark (CP1 only) never looks as if CP2 and CP3 are missing. Events from before a config change still show.
 */
export const shownCheckpoints = (enabled: readonly Checkpoint[], hasData: (cp: Checkpoint) => boolean) =>
  Checkpoint.options.filter((cp) => enabled.includes(cp) || hasData(cp))

export type TimelineGroup = { checkpoint: Checkpoint | null; rows: TimelineRow[]; blocked: number }

const group = (checkpoint: Checkpoint | null, events: AuditEvent[]): TimelineGroup => {
  const own = events.filter((e) => e.checkpoint === checkpoint)
  return {
    checkpoint,
    rows: collapseScans(own),
    blocked: countBlocked(own),
  }
}

/** CP1, CP2, CP3 (see shownCheckpoints), then a general group for events with `checkpoint: null`, only when it has any. */
export function buildTimeline(events: AuditEvent[], enabled: readonly Checkpoint[]): TimelineGroup[] {
  const groups = shownCheckpoints(enabled, (cp) => events.some((e) => e.checkpoint === cp)).map((cp) => group(cp, events))
  const general = group(null, events)
  return general.rows.length > 0 ? [...groups, general] : groups
}

export type OverrideRow = { checkpoint: Checkpoint | null; row: EventRow; reason: string | null; missing: ShortLine[] }

/** Every override on the order, so the screen can put them above the record without a click. */
export const overridesOf = (groups: TimelineGroup[]): OverrideRow[] =>
  groups.flatMap((g) =>
    g.rows.flatMap((row) =>
      row.kind === 'event' && row.detail.type === 'OVERRIDE'
        ? [{ checkpoint: g.checkpoint, row, reason: row.detail.reason, missing: row.detail.missing }]
        : [],
    ),
  )
