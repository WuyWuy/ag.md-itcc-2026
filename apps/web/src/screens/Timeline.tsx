import { useEffect, useState, type ReactNode } from 'react'
import { Checkpoint, ComplaintVia, TimelineResponse, type AuditEvent, type CountryConfig, type Order } from '@agmd/shared'
import { ArrowLeft, Check, CircleX, ImageOff, Repeat, type LucideIcon } from 'lucide-react'
import { Button, cx, DataTag, Sheet, showToast } from '../components/ui'
import { actions } from '../data/store'
import { api, ApiRequestError } from '../lib/api'
import { clock, deliveryDay, deliveryWindow, seconds, shortDay } from '../lib/format'
import { useT, type Dict } from '../lib/i18n'
import { href } from '../lib/router'
import {
  buildTimeline,
  complaintsOf,
  failedErpExport,
  overridesOf,
  type Complaint,
  type EventDetail,
  type OrderField,
  type OverrideRow,
  type ShortLine,
  type TimelineGroup,
  type TimelineRow,
} from '../lib/timeline'
import { useResource } from '../lib/useResource'

// Answers one question when a customer complains: which checkpoint caught the error, who overrode it, and why.
// The left column is the answer, the right column is the record behind it. The two actions are logging the
// customer's complaint on the order (D-030) and sending an approved order to the ERP again after its export failed
// (D-028); everything else is read only.

const orderNo = (id: string) => id.replace(/^ord_/, '').slice(-6)

type Loaded = { order: Order; events: AuditEvent[]; enabled: Checkpoint[] }

async function loadTimeline(orderId: string): Promise<Loaded> {
  const id = encodeURIComponent(orderId)
  const [events, order, configs] = await Promise.all([
    api<unknown>('GET', `/api/orders/${id}/timeline`),
    api<Order>('GET', `/api/orders/${id}`),
    api<CountryConfig[]>('GET', '/api/country-config'),
  ])
  return {
    order,
    events: TimelineResponse.parse(events),
    // The order's own country, not the one chosen in the top bar: this order went through that country's checkpoints.
    enabled: configs.find((c) => c.country === order.country)?.enabledCheckpoints ?? [],
  }
}

export function Timeline({ orderId }: { orderId: string }) {
  const t = useT()
  const res = useResource(() => loadTimeline(orderId), orderId)

  if (res.error instanceof ApiRequestError && res.error.status === 404) {
    return (
      <main className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6">
        <h1 className="text-2xl font-semibold">{t.orderNotFound}</h1>
        <p className="mt-2 text-ink-2">
          {t.maybeRemoved}{' '}
          <a href={href({ name: 'overview' })} className="underline underline-offset-4">
            {t.backToOverview}
          </a>
        </p>
      </main>
    )
  }
  if (res.error) {
    return (
      <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-6">
        <BackLink />
        <div role="alert">
          <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.timelineFailed}</h1>
          <p className="mt-2 max-w-prose text-ink-2">{res.error instanceof ApiRequestError ? res.error.message : t.unexpectedData}</p>
        </div>
        <Button className="mt-4" onClick={res.retry}>
          {t.tryAgain}
        </Button>
      </main>
    )
  }
  return res.data ? <OrderRecord {...res.data} onChanged={res.retry} /> : <TimelineSkeleton />
}

function BackLink() {
  const t = useT()
  return (
    <a
      href={href({ name: 'overview' })}
      className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink-2 transition-colors duration-150 hover:text-ink"
    >
      <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
      {t.overview}
    </a>
  )
}

/** What every row needs to turn data into words and depot-local times. */
type Ctx = { t: Dict; order: Order; enabled: Checkpoint[]; multiDay: boolean }

const timeOf = (iso: string, { t, order }: Ctx) => clock(iso, order.country, t.locale)
const whoOf = (row: TimelineRow, t: Dict) => (row.actorRole ? `${row.actor} · ${t.role[row.actorRole]}` : row.actor)

function OrderRecord({ order, events, enabled, onChanged }: Loaded & { onChanged: () => void }) {
  const t = useT()
  const groups = buildTimeline(events, enabled)
  const overrides = overridesOf(groups)
  const erpFailure = order.status === 'DRAFT' || order.status === 'REJECTED' ? null : failedErpExport(events)
  const complaints = complaintsOf(events)
  const [name, ...rest] = (order.customerRef ?? t.unknownSender).split(', ')
  const org = rest.length > 0 ? rest : [order.customer?.customer?.company].filter((c): c is string => Boolean(c))
  const days = new Set(events.map((e) => shortDay(e.createdAt, order.country, t.locale)))
  const ctx: Ctx = { t, order, enabled, multiDay: days.size > 1 }

  // A direct link or a reload starts on Sweden. The top bar and the way back should match the order on screen.
  useEffect(() => {
    actions.setCountry(order.country)
  }, [order.country])

  return (
    <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-6">
      <BackLink />
      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{name}</h1>
        <p className="text-ink-2">
          {org.length > 0 && <>{org.join(', ')} · </>}
          <span className="tabular-nums">{t.orderNo(orderNo(order.id))}</span> ·{' '}
          <span className={order.status === 'REJECTED' ? 'text-bad' : undefined}>{t.status[order.status]}</span>
        </p>
      </div>
      {enabled.length < Checkpoint.options.length && <p className="mt-1 text-sm text-ink-3">{t.runsOnly(t.country[order.country], enabled.join(t.and))}</p>}

      {/* Laptop: answer and order on the left, record on the right. Phone: answer, record, then the order, so the
          lines never push the record down. `contents` lets the two left blocks take part in that order. */}
      <div className="mt-6 flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start">
        <div className="contents lg:sticky lg:top-24 lg:col-span-5 lg:flex lg:flex-col lg:gap-4">
          <div className="order-1 flex flex-col gap-4">
            {complaints.map((c) => (
              <ComplaintPanel key={c.id} complaint={c} ctx={ctx} />
            ))}
            {overrides.length > 0 ? (
              overrides.map((o) => <OverridePanel key={o.row.id} item={o} ctx={ctx} />)
            ) : (
              <Sheet className="p-5" aria-label={t.noOverrides}>
                <h2 className="font-medium">{t.noOverrides}</h2>
                <p className="mt-0.5 text-sm text-ink-2">{t.noOverridesBody}</p>
              </Sheet>
            )}
            {erpFailure && <ErpNotSentPanel orderId={order.id} failure={erpFailure} onSent={onChanged} />}
            <LogComplaint orderId={order.id} onSaved={onChanged} />
          </div>
          <div className="order-3">
            <OrderSheet order={order} enabled={enabled} />
          </div>
        </div>
        <div className="order-2 flex min-w-0 flex-col gap-4 lg:col-span-7">
          {groups.map((g) => (
            <GroupSheet key={g.checkpoint ?? 'general'} group={g} ctx={ctx} />
          ))}
        </div>
      </div>
    </main>
  )
}

// ---------- The answer ----------

/** A complaint on this order (D-030): what the customer said, how it came in and who wrote it down. */
function ComplaintPanel({ complaint, ctx }: { complaint: Complaint; ctx: Ctx }) {
  const { t } = ctx
  const who = complaint.actorRole ? `${complaint.actor} · ${t.role[complaint.actorRole]}` : complaint.actor
  return (
    <Sheet className="p-5" aria-label={t.complaint.title}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-medium">{t.complaint.title}</h2>
        <time dateTime={complaint.at} className="shrink-0 text-sm text-ink-3">
          {ctx.multiDay && `${shortDay(complaint.at, ctx.order.country, t.locale)} `}
          {timeOf(complaint.at, ctx)}
        </time>
      </div>
      <p className="mt-2 text-lg leading-snug wrap-anywhere">{complaint.text ? t.quoted(complaint.text) : t.notGiven}</p>
      <p className="mt-2 text-sm text-ink-2">{[complaint.via && t.complaint.via[complaint.via], t.complaint.loggedBy(who)].filter(Boolean).join(' · ')}</p>
    </Sheet>
  )
}

/** Writes the customer's complaint on this order (POST /api/orders/:id/complaints). Closed until someone needs it. */
function LogComplaint({ orderId, onSaved }: { orderId: string; onSaved: () => void }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [via, setVia] = useState<ComplaintVia>('PHONE')
  const [text, setText] = useState('')
  const [saving, setSaving] = useState(false)
  const ready = text.trim().length >= 5 && !saving
  if (!open) {
    return (
      <Button className="self-start" onClick={() => setOpen(true)}>
        {t.complaint.log}
      </Button>
    )
  }
  return (
    <Sheet className="p-5" aria-label={t.complaint.log}>
      <form
        className="flex flex-col gap-3"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!ready) return
          setSaving(true)
          const ok = await actions.logComplaint(orderId, via, text.trim())
          setSaving(false)
          if (!ok) return // the store showed why; the text stays for another try
          showToast(t.complaint.saved, text.trim())
          setText('')
          setOpen(false)
          onSaved()
        }}
      >
        <label htmlFor="complaint-text" className="font-medium">
          {t.complaint.textLabel}
        </label>
        <textarea
          id="complaint-text"
          autoFocus
          rows={3}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
          placeholder={t.complaint.placeholder}
          className="w-full resize-y rounded-[var(--radius-inner)] bg-ground px-4 py-3 leading-relaxed outline-none placeholder:text-ink-3 focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
        />
        <label className="flex items-center gap-3 text-sm">
          <span className="font-medium text-ink-3">{t.complaint.viaLabel}</span>
          <select
            value={via}
            onChange={(e) => setVia(e.target.value as ComplaintVia)}
            className="h-9 rounded-[var(--radius-inner)] bg-sheet px-2 shadow-[0_0_0_1px_var(--color-edge)] outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink)]"
          >
            {ComplaintVia.options.map((v) => (
              <option key={v} value={v}>
                {t.complaint.via[v]}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-3">{t.complaint.logHint}</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t.cancel}
            </Button>
            <Button variant="primary" type="submit" disabled={!ready}>
              {t.complaint.save}
            </Button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}

/** The order is approved but its last ERP export failed. One button sends it again (POST /api/orders/:id/export). */
function ErpNotSentPanel({
  orderId,
  failure,
  onSent,
}: {
  orderId: string
  failure: NonNullable<ReturnType<typeof failedErpExport>>
  onSent: () => void
}) {
  const t = useT()
  const [sending, setSending] = useState(false)
  const send = async () => {
    setSending(true)
    const res = await actions.retryExport(orderId)
    setSending(false)
    if (!res) return // refused or unreachable: the store showed why
    if (res.error) showToast(t.stillNotInErpToast, res.error, 'warning')
    else showToast(t.sentAgainToast, [t.connectorName[res.connector], res.reference].filter(Boolean).join(' · '))
    onSent()
  }
  return (
    <Sheet className="p-5" aria-label={t.notInErp}>
      <h2 className="font-medium text-bad">{t.notInErp}</h2>
      <p className="mt-0.5 text-sm text-ink-2">{t.notInErpBody}</p>
      {(failure.connector || failure.error) && (
        <p className="mt-1 text-sm text-ink-3">{[failure.connector && t.connectorName[failure.connector], failure.error].filter(Boolean).join(' · ')}</p>
      )}
      <Button className="mt-3" onClick={send} disabled={sending}>
        {sending ? t.sending : t.sendToErpAgain}
      </Button>
    </Sheet>
  )
}

function shortLineLabel(m: ShortLine, { t, order }: Ctx) {
  const line = order.lines.find((l) => l.id === m.lineId) ?? order.lines.find((l) => l.lineNo === m.lineNo)
  const no = m.lineNo ?? line?.lineNo ?? null
  const name = line?.product?.nameSv ?? line?.rawText ?? null
  return [no !== null ? t.lineNo(no) : null, name].filter(Boolean).join(' · ') || t.event.aLine
}

const shortCount = (m: ShortLine, t: Dict) => (m.picked !== null && m.ordered !== null ? t.pickedOf(m.picked, m.ordered) : null)

/** The page inverts here, like the toast, because this is the one thing the reader came for. No new hue is needed. */
function OverridePanel({ item, ctx }: { item: OverrideRow; ctx: Ctx }) {
  const { t } = ctx
  return (
    <section className="rounded-[var(--radius-sheet)] bg-ink p-5 text-sheet shadow-[var(--shadow-sheet)]" aria-label={t.event.override}>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-medium">
          {item.checkpoint ? t.overriddenAt(`${item.checkpoint} ${t.checkpoint[item.checkpoint]}`) : t.event.override}
        </h2>
        <time dateTime={item.row.at} className="shrink-0 text-sheet/70">
          {timeOf(item.row.at, ctx)}
        </time>
      </div>
      <p className="mt-3 text-[22px] leading-tight font-semibold wrap-anywhere">{item.reason ? t.quoted(item.reason) : t.notGiven}</p>
      <p className="mt-2 text-sheet/70">{whoOf(item.row, t)}</p>
      {item.missing.length > 0 && (
        <ul role="list" className="mt-4 border-t border-sheet/15 pt-3">
          {item.missing.map((m, i) => (
            <li key={m.lineId ?? i} className="flex items-baseline justify-between gap-4 py-0.5">
              <span className="min-w-0 wrap-anywhere">{shortLineLabel(m, ctx)}</span>
              <span className="shrink-0 tabular-nums">{shortCount(m, t)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function OrderSheet({ order, enabled }: { order: Order; enabled: Checkpoint[] }) {
  const t = useT()
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  const scanned = enabled.includes('CP2') && (order.status === 'PICKING' || order.status === 'PICKED' || order.status === 'LOADED')
  const closed = order.status === 'PICKED' || order.status === 'LOADED'
  return (
    <Sheet className="overflow-hidden" aria-label={t.lines}>
      <dl className="grid grid-cols-1 gap-3 border-b border-line px-5 py-4 sm:grid-cols-2">
        <div>
          <dt className="text-[13px] font-medium text-ink-3">{t.deliveryDate}</dt>
          <dd>
            {order.deliveryDate ? deliveryDay(order.deliveryDate, t.locale) : t.notGiven}
            {slot && <span className="block text-sm text-ink-3 tabular-nums">{slot}</span>}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[13px] font-medium text-ink-3">{t.deliveryAddress}</dt>
          <dd className="wrap-anywhere">{order.deliveryAddress ?? t.notGiven}</dd>
        </div>
      </dl>
      <h2 className="px-5 pt-4 text-lg font-semibold">{t.lines}</h2>
      <ul role="list" className="mt-1 pb-2">
        {order.lines.map((l) => {
          const counted = scanned && Boolean(l.product?.barcoded) && l.qty !== null
          const short = counted && closed ? Math.max(0, l.qty! - l.pickedQty) : 0
          return (
            <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 px-5 py-2.5">
              <span className="min-w-0">
                <span className="block wrap-anywhere">{l.product?.nameSv ?? l.rawText}</span>
                {l.product && <span className="block font-mono text-[13px] text-ink-3">{l.product.sku}</span>}
              </span>
              <span className="text-right">
                {counted ? (
                  <span className={cx('tabular-nums', short > 0 && 'font-semibold')}>
                    {l.pickedQty}/{l.qty}
                  </span>
                ) : (
                  <span className="tabular-nums">{l.qty ?? t.notGiven}</span>
                )}{' '}
                <span className="text-sm text-ink-3">{l.unit}</span>
                {short > 0 && <span className="block text-sm font-medium">{t.itemsShort(short)}</span>}
                {scanned && !counted && <span className="block text-sm text-ink-3">{t.noBarcode}</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </Sheet>
  )
}

// ---------- The record ----------

function GroupSheet({ group, ctx }: { group: TimelineGroup; ctx: Ctx }) {
  const { t, order, enabled } = ctx
  const cp = group.checkpoint
  const dayOf = (r: TimelineRow) => shortDay(r.at, order.country, t.locale)
  return (
    <Sheet className="overflow-hidden" aria-label={cp ? `${cp} ${t.checkpoint[cp]}` : t.otherEvents}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 border-b border-line px-5 py-3.5">
        <h2 className="flex flex-wrap items-center gap-x-2 text-lg font-semibold">
          {cp ? (
            <span>
              <span className="font-medium text-ink-3">{cp}</span> {t.checkpoint[cp]}
            </span>
          ) : (
            t.otherEvents
          )}
          {/* The API can log an event at a checkpoint the country does not run, such as ORDER_CREATED under CP1 in Norway. */}
          {cp && !enabled.includes(cp) && <DataTag>{t.offIn(t.country[order.country])}</DataTag>}
        </h2>
        {group.blocked > 0 && (
          <p className="text-sm font-medium text-bad">
            <span className="tabular-nums">{group.blocked}</span> {t.errorsBlocked(group.blocked)}
          </p>
        )}
      </header>
      {group.rows.length > 0 ? (
        <ul role="list">
          {group.rows.map((row, i) => (
            <Row key={row.id} row={row} ctx={ctx} day={ctx.multiDay && (i === 0 || dayOf(row) !== dayOf(group.rows[i - 1]!)) ? dayOf(row) : null} />
          ))}
        </ul>
      ) : (
        <p className="px-5 py-4 text-sm text-ink-3">{order.status === 'REJECTED' ? t.notReached : t.nothingYet}</p>
      )}
    </Sheet>
  )
}

type Tone = 'plain' | 'ok' | 'bad' | 'dup' | 'override'

const TONE: Record<Tone, { text: string; Icon: LucideIcon | null }> = {
  plain: { text: 'font-medium', Icon: null },
  override: { text: 'font-semibold', Icon: null },
  ok: { text: 'font-medium text-ok', Icon: Check }, // a person settled it, so green with a check (The Earned Green Rule)
  bad: { text: 'font-medium text-bad', Icon: CircleX },
  dup: { text: 'font-medium text-dup-ink', Icon: Repeat }, // same word, colour and icon as on the Pick screen
}

type RowView = {
  tone: Tone
  title: string
  note?: ReactNode[]
  reason?: string | null
  simulated?: boolean
  lines?: ShortLine[]
  photo?: { url: string | null }
}

const Code = ({ children }: { children: string }) => <span className="font-mono text-[13px]">{children}</span>

const orderFieldName = (field: OrderField, t: Dict) =>
  ({ customer: t.event.customer, date: t.deliveryDate, time: t.deliveryTime, address: t.deliveryAddress })[field]

/** The one place that turns an event into words. No default case: a new event type does not compile until it is handled here. */
function viewOf(d: EventDetail, { t }: Ctx): RowView {
  const e = t.event
  switch (d.type) {
    case 'ORDER_CREATED':
      return {
        tone: 'plain',
        title: e.created,
        note: [d.channel && t.channelOfOrder[d.channel], d.lineCount !== null && t.lineCount(d.lineCount)],
      }
    case 'AI_EXTRACTED':
      return {
        tone: 'plain',
        title: e.aiDrafted,
        note: [
          d.lines !== null && t.lineCount(d.lines),
          d.needsReview ? e.linesToCheck(d.needsReview) : null,
          d.latencyMs !== null && `${seconds(d.latencyMs, t.locale)} s`,
          d.model,
          d.promptVersion && <Code key="prompt">{d.promptVersion}</Code>,
          d.replayed && e.aiReplayed,
        ],
      }
    case 'LINE_EDITED': {
      const line = d.lineNo !== null ? t.lineNo(d.lineNo) : e.aLine
      return {
        tone: 'plain',
        title: d.qty || d.sku ? e.lineChanged(line) : e.lineConfirmed(line),
        note: [
          d.qty && e.qtyChange(String(d.qty.from ?? t.notGiven), String(d.qty.to ?? t.notGiven)),
          d.sku && (
            <span key="sku">
              {e.skuChangeLabel} <Code>{d.sku.from ?? t.notGiven}</Code> {e.to} <Code>{d.sku.to ?? t.notGiven}</Code>
            </span>
          ),
        ],
      }
    }
    case 'ORDER_EDITED':
      return { tone: 'plain', title: e.orderEdited, note: d.changed.map((f) => orderFieldName(f, t)) }
    case 'ORDER_APPROVED':
      return d.auto
        ? { tone: 'plain', title: e.approvedAuto, note: [d.reason] }
        : { tone: 'ok', title: e.approved, note: [d.needsReviewLines ? e.stillFlagged(d.needsReviewLines) : null] }
    case 'ORDER_REJECTED':
      return { tone: 'bad', title: e.rejected, reason: d.reason }
    case 'ERP_EXPORTED':
      return {
        tone: 'plain',
        title: e.erpSent,
        simulated: d.simulated,
        note: [
          d.retry && e.erpRetry,
          d.connector && t.connectorName[d.connector],
          d.reference && <Code key="reference">{d.reference}</Code>,
          d.lineCount !== null && t.lineCount(d.lineCount),
        ],
      }
    case 'ERP_EXPORT_FAILED':
      return { tone: 'bad', title: e.erpFailed, simulated: d.simulated, note: [d.retry && e.erpRetry, d.connector && t.connectorName[d.connector], d.error] }
    case 'PICKING_STARTED':
      return { tone: 'plain', title: e.pickingStarted, note: [d.auto && e.startedByScan] }
    case 'ITEM_SCANNED':
      return {
        tone: d.result === null || d.result === 'OK' ? 'plain' : d.result === 'DUPLICATE' ? 'dup' : 'bad',
        title: d.result ? e.scan[d.result] : e.scanUnknown,
        note: [
          d.product,
          d.code && <Code key="code">{d.code}</Code>,
          d.lineNo !== null && t.lineNo(d.lineNo),
          d.result === 'OVER' && d.picked !== null && d.ordered !== null && t.pickedOf(d.picked, d.ordered),
        ],
      }
    case 'CLOSE_BLOCKED':
      return { tone: 'bad', title: e.closeBlocked, lines: d.missing }
    case 'OVERRIDE':
      return { tone: 'override', title: e.override, reason: d.reason, lines: d.missing }
    case 'PICKING_CLOSED':
      return {
        tone: d.overridden === false ? 'ok' : 'plain',
        title: d.overridden === true ? e.closedShort : e.closed,
        note: [d.picked !== null && d.ordered !== null && e.closedProgress(d.picked, d.ordered)],
      }
    case 'LOAD_BLOCKED':
      return { tone: 'bad', title: e.loadBlocked, note: [d.status && e.orderWas(t.status[d.status])] }
    case 'PHOTO_ATTACHED':
      return {
        tone: 'plain',
        title: e.photo,
        note: [d.facesDetected === 0 ? e.noFaces : d.facesDetected !== null && d.blurred === true && e.facesBlurred(d.facesDetected)],
        photo: { url: d.url },
      }
    case 'COUNTRY_CONFIG_CHANGED':
      return { tone: 'plain', title: e.configChanged }
    case 'COMPLAINT_RECEIVED':
      return { tone: 'plain', title: e.complaint, reason: d.text, note: [d.via && t.complaint.via[d.via]] }
  }
}

function Row({ row, ctx, day }: { row: TimelineRow; ctx: Ctx; day: string | null }) {
  const { t } = ctx
  const view: RowView =
    row.kind === 'scans'
      ? {
          tone: 'plain',
          title: t.event.counted(row.count),
          note: [timeOf(row.at, ctx) !== timeOf(row.until, ctx) && t.event.untilTime(timeOf(row.at, ctx), timeOf(row.until, ctx))],
        }
      : viewOf(row.detail, ctx)
  const { text, Icon } = TONE[view.tone]
  const notes = (view.note ?? []).filter(Boolean)
  const lit = view.tone === 'override'

  return (
    <li className="border-b border-line last:border-b-0">
      {/* The override stands out in the record too: the same 5% ink wash and ink ring as a lit draft line. */}
      <div
        className={cx(
          'grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-3 py-3 sm:grid-cols-[3.25rem_minmax(0,1fr)_auto] sm:gap-x-4',
          lit ? 'm-2 rounded-[var(--radius-inner)] bg-ink/[0.05] px-3 shadow-[inset_0_0_0_1px_var(--color-ink)]' : 'px-5',
        )}
      >
        <span className="text-ink-3">
          {day && <span className="block text-[13px]">{day}</span>}
          <time dateTime={row.at} className="tabular-nums">
            {timeOf(row.at, ctx)}
          </time>
        </span>
        <div className="min-w-0">
          <p className={cx('flex flex-wrap items-center gap-x-2 gap-y-1', text)}>
            <span className="inline-flex min-w-0 items-center gap-1.5">
              {Icon && <Icon className="size-4 shrink-0" strokeWidth={2} aria-hidden />}
              {view.title}
            </span>
            {view.simulated && <DataTag>{t.simulated}</DataTag>}
          </p>
          {view.reason !== undefined && <p className="mt-0.5 wrap-anywhere">{view.reason ? t.quoted(view.reason) : t.notGiven}</p>}
          {notes.length > 0 && (
            <p className="mt-0.5 text-sm text-ink-2 wrap-anywhere">
              {notes.map((n, i) => (
                <span key={i}>
                  {i > 0 && ' · '}
                  {n}
                </span>
              ))}
            </p>
          )}
          {view.lines && view.lines.length > 0 && (
            <ul role="list" className="mt-0.5 text-sm text-ink-2">
              {view.lines.map((m, i) => (
                <li key={m.lineId ?? i} className="wrap-anywhere">
                  {shortLineLabel(m, ctx)}
                  {shortCount(m, t) && `: ${shortCount(m, t)}`}
                </li>
              ))}
            </ul>
          )}
          {view.photo && <PhotoThumb url={view.photo.url} />}
        </div>
        <p className="col-start-2 mt-1 text-sm text-ink-2 sm:col-start-auto sm:mt-0 sm:text-right sm:whitespace-nowrap">{whoOf(row, t)}</p>
      </div>
    </li>
  )
}

function PhotoThumb({ url }: { url: string | null }) {
  const t = useT()
  const [broken, setBroken] = useState(false)
  if (!url || broken) {
    return (
      <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-ink-3">
        <ImageOff className="size-4 shrink-0" strokeWidth={2} aria-hidden />
        {t.event.photoMissing}
      </p>
    )
  }
  return (
    <a href={url} target="_blank" rel="noreferrer" aria-label={t.event.photoOpen} className="mt-2 block w-fit rounded-[var(--radius-inner)]">
      <img
        src={url}
        alt={t.event.photoAlt}
        loading="lazy"
        onError={() => setBroken(true)}
        className="h-24 w-36 rounded-[var(--radius-inner)] bg-ground object-cover outline outline-1 -outline-offset-1 outline-[oklch(0_0_0/0.1)]"
      />
    </a>
  )
}

function TimelineSkeleton() {
  const t = useT()
  return (
    <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-6">
      <BackLink />
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <div aria-hidden>
        <span className="t-skel-bar mt-2 h-[35px] w-64 max-w-full" />
        <div className="mt-6 flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start">
          <Sheet className="p-5 lg:col-span-5">
            <span className="t-skel-bar h-5 w-40" />
            <span className="t-skel-bar mt-3 h-4 w-64 max-w-full" />
          </Sheet>
          <Sheet className="p-5 lg:col-span-7">
            <span className="t-skel-bar h-6 w-44" />
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="t-skel-bar mt-4 h-10 w-full" />
            ))}
          </Sheet>
        </div>
      </div>
    </main>
  )
}
