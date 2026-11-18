import { useId, useState, type ReactNode } from 'react'
import { mockCountryConfigs, type Country, type OrderLine } from '@agmd/shared'
import { ArrowLeft, Check, MapPin, Pencil } from 'lucide-react'
import { ChannelLabel } from '../components/Channel'
import { OrderFailed, OrderSkeleton, StaleNotice } from '../components/LoadStates'
import { Button, cx, DataTag, PopNumber, Sheet, showToast, Swap } from '../components/ui'
import { CATALOG, lineAi, lineHuman, type DemoOrder, type SourceMessage } from '../data/demo'
import { actions, openDecisions, useStore } from '../data/store'
import { clock, deliveryDay, deliveryWindow, seconds } from '../lib/format'
import { useT, type Dict } from '../lib/i18n'
import { loadView } from '../lib/ordersLoad'
import { href, navigate } from '../lib/router'

const orderNo = (id: string) => id.replace(/^ord_/, '')

/** Keeps "checked by a person" and "matched by AI" apart, so approval never claims more than happened. */
function whoChecked(order: DemoOrder, t: Dict) {
  const checked = order.lines.filter((l) => lineHuman(l))
  const by = [...new Set(checked.map((l) => lineHuman(l)!.by))].join(t.and)
  const matched = order.lines.length - checked.length
  const parts = [checked.length && t.checkedByWho(checked.length, by), matched && t.matchedByAi(matched)]
  return parts.filter(Boolean).join(', ')
}

const connectorOf = (c: Country) => mockCountryConfigs.find((x) => x.country === c)?.connector ?? 'NONE'

export function Review({ orderId }: { orderId: string }) {
  const { orders, loaded, loadFailure } = useStore()
  const t = useT()
  const order = orders.find((o) => o.id === orderId)
  const [lit, setLit] = useState<string | null>(null)
  const view = loadView(Boolean(order), { loaded, loadFailure })
  const page = { wide: true, backHref: href({ name: 'inbox' }), backLabel: t.inbox }

  if (view === 'loading') return <OrderSkeleton {...page} />
  if (view === 'failed' && loadFailure) return <OrderFailed failure={loadFailure} {...page} />
  if (!order) {
    return (
      <main className="mx-auto max-w-[1440px] px-4 py-16 sm:px-6">
        <h1 className="text-2xl font-semibold">{t.orderNotFound}</h1>
        <p className="mt-2 text-ink-2">
          {t.maybeRemoved}{' '}
          <a href={href({ name: 'inbox' })} className="underline underline-offset-4">
            {t.backToInbox}
          </a>
        </p>
      </main>
    )
  }

  const [name, ...rest] = (order.customerRef ?? t.unknownSender).split(', ')
  // The AI often reads only the person ("Erik Sandberg"); the CRM then gives the company.
  const org = rest.length > 0 ? rest : [order.customer?.customer?.company].filter((c): c is string => Boolean(c))

  return (
    <main className="mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-6">
      <a
        href={href({ name: 'inbox' })}
        className="-ml-2 inline-flex h-9 items-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink-2 transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
        {t.inbox}
      </a>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{name}</h1>
        <p className="text-ink-2">
          {org.length > 0 && <>{org.join(', ')} · </>}
          <span className="tabular-nums">{t.orderNo(orderNo(order.id))}</span> · {t.status[order.status]}
        </p>
      </div>

      <StaleNotice about="order" className="mt-4" />

      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:sticky lg:top-24 lg:col-span-5">
          {order.customer && <CustomerPanel order={order} />}
          <SourcePanel order={order} lit={lit} setLit={setLit} />
        </div>
        <div className="lg:col-span-7">
          <DraftPanel order={order} lit={lit} setLit={setLit} />
        </div>
      </div>
    </main>
  )
}

// ---------- Left: who sent it, from the country's CRM (read only, D-029) ----------

function CustomerPanel({ order }: { order: DemoOrder }) {
  const t = useT()
  const crm = order.customer!
  const c = crm.customer
  const src = t.crm.source[crm.source]
  return (
    <Sheet aria-label={t.crm.title}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 text-sm">
        <span className="font-medium text-ink-2">{t.crm.title}</span>
        <DataTag>{t.crm.sourceTag[crm.source]}</DataTag>
      </div>
      {c ? (
        <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
          <div>
            <dt className="text-[13px] font-medium text-ink-3">{t.crm.company}</dt>
            <dd className="mt-1">
              <span className="block font-medium">{c.company ?? t.notGiven}</span>
              <span className="block text-sm text-ink-2">{c.name}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[13px] font-medium text-ink-3">{crm.site ? t.crm.site : t.crm.sites}</dt>
            <dd className="mt-1">
              {crm.site ? (
                <>
                  <span className="flex items-center gap-1.5 font-medium">
                    <MapPin className="size-4 shrink-0 text-ink-3" strokeWidth={2} aria-hidden />
                    {crm.site.name}
                  </span>
                  <span className="block text-sm text-ink-2">{crm.site.address}</span>
                  {crm.siteFrom && <span className="mt-1 block text-[13px] text-ink-3">{t.crm.siteFrom[crm.siteFrom]}</span>}
                </>
              ) : c.sites.length === 0 ? (
                <span className="text-ink-3">{t.crm.noSites}</span>
              ) : (
                <>
                  <ul role="list" className="flex flex-col gap-1.5">
                    {c.sites.map((s) => (
                      <li key={s.name}>
                        <span className="block font-medium">{s.name}</span>
                        <span className="block text-sm text-ink-2">{s.address}</span>
                      </li>
                    ))}
                  </ul>
                  <span className="mt-1.5 block text-[13px] text-ink-3">
                    {order.deliveryAddress ? t.crm.addressNotSite : t.crm.noSiteSaid}
                  </span>
                </>
              )}
            </dd>
          </div>
        </dl>
      ) : (
        <div className="p-5">
          <p className="font-medium">{t.crm.unknown}</p>
          <p className="mt-0.5 text-sm text-ink-2">{t.crm.unknownBody(src)}</p>
        </div>
      )}
      <p className="border-t border-line px-5 py-3 text-[13px] text-ink-3">{t.crm.readOnly(src)}</p>
    </Sheet>
  )
}

// ---------- Left: the message exactly as the customer sent it ----------

function SourcePanel({ order, lit, setLit }: { order: DemoOrder; lit: string | null; setLit: (id: string | null) => void }) {
  const t = useT()
  const s = order.source
  return (
    <Sheet aria-label={t.originalMessage}>
      <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 text-sm">
        <ChannelLabel source={s} />
        {s.kind !== 'structured' && (
          <span className="text-ink-3">
            {s.from.replace(/ <.*>$/, '')} · {clock(s.sentAt, order.country, t.locale)}
          </span>
        )}
      </div>
      <div className="p-5">
        <SourceBody source={s} order={order} lit={lit} setLit={setLit} />
      </div>
      {s.kind !== 'structured' && s.kind !== 'photo' && (
        <p className="hidden px-5 pb-4 text-sm text-ink-3 lg:block">{t.traceHint}</p>
      )}
    </Sheet>
  )
}

function SourceBody({
  source,
  order,
  lit,
  setLit,
}: {
  source: SourceMessage
  order: DemoOrder
  lit: string | null
  setLit: (id: string | null) => void
}) {
  const t = useT()
  switch (source.kind) {
    case 'sms':
      return (
        <div className="max-w-[44ch] rounded-[18px] rounded-bl-md bg-ground px-4 py-3 text-base leading-relaxed whitespace-pre-line">
          <Traced body={source.body} lines={order.lines} lit={lit} setLit={setLit} />
        </div>
      )
    case 'email':
      return (
        <div>
          <p className="font-semibold">{source.subject}</p>
          <p className="mt-0.5 text-sm text-ink-3">{source.from}</p>
          <div className="mt-4 text-base leading-relaxed whitespace-pre-line">
            <Traced body={source.body} lines={order.lines} lit={lit} setLit={setLit} />
          </div>
        </div>
      )
    case 'photo':
      return (
        <figure>
          <img
            src={source.url}
            alt={t.orderPhoto(source.fileName)}
            className="max-h-[60vh] w-full rounded-[var(--radius-inner)] bg-ground object-contain outline outline-1 -outline-offset-1 outline-[oklch(0_0_0/0.1)]"
          />
          <figcaption className="mt-2 text-sm text-ink-3">{source.fileName}</figcaption>
        </figure>
      )
    case 'structured':
      return (
        <p className="text-ink-2">{t.structuredSource(source.system)}</p>
      )
  }
}

/** Splits the message into plain text and the phrases each draft line was read from. */
function Traced({
  body,
  lines,
  lit,
  setLit,
}: {
  body: string
  lines: OrderLine[]
  lit: string | null
  setLit: (id: string | null) => void
}) {
  const hits = lines
    .map((l) => ({ line: l, at: body.indexOf(l.rawText) }))
    .filter((h) => h.at >= 0)
    .sort((a, b) => a.at - b.at)

  const parts: ReactNode[] = []
  let cursor = 0
  for (const { line, at } of hits) {
    if (at < cursor) continue
    parts.push(body.slice(cursor, at))
    parts.push(
      <mark
        key={line.id}
        className="trace text-inherit"
        data-flagged={line.needsReview}
        data-lit={lit === line.id}
        onMouseEnter={() => setLit(line.id)}
        onMouseLeave={() => setLit(null)}
      >
        {line.rawText}
      </mark>,
    )
    cursor = at + line.rawText.length
  }
  parts.push(body.slice(cursor))
  return <>{parts}</>
}

// ---------- Right: the draft order ----------

function DraftPanel({
  order,
  lit,
  setLit,
}: {
  order: DemoOrder
  lit: string | null
  setLit: (id: string | null) => void
}) {
  const t = useT()
  const editable = order.status === 'DRAFT'
  return (
    <div className="flex flex-col gap-4">
      <Sheet aria-label={t.draftOrder}>
        <DeliveryFields order={order} editable={editable} />

        <div className="flex items-baseline justify-between gap-3 border-t border-line px-5 pt-5 pb-2">
          <h2 className="text-lg font-semibold">{t.lines}</h2>
          <span className="text-sm text-ink-3">{t.lineCount(order.lines.length)}</span>
        </div>

        <div className="hidden grid-cols-[28px_minmax(0,1fr)_minmax(0,1.25fr)_64px_40px] gap-x-4 px-5 pb-2 text-[13px] font-medium text-ink-3 sm:grid">
          <span>#</span>
          <span>{t.colWrote}</span>
          <span>{t.colProduct}</span>
          <span className="text-right">{t.colQty}</span>
          <span />
        </div>

        <ol className="px-2 pb-2">
          {order.lines.map((l) => (
            <LineRow key={l.id} order={order} line={l} editable={editable} lit={lit === l.id} setLit={setLit} />
          ))}
        </ol>

        <p className="border-t border-line px-5 py-3.5 text-sm text-ink-3">
          {order.ai ? (
            <>
              {t.aiDrafted(seconds(order.ai.latencyMs, t.locale), order.ai.model.startsWith('demo') ? t.demoModel : order.ai.model)}
              <span className="font-mono text-[13px]">{order.ai.promptVersion}</span>
              {order.ai.replayed && t.replayed}
            </>
          ) : (
            t.noAi
          )}
        </p>
      </Sheet>

      <ActionBar order={order} />
    </div>
  )
}

function DeliveryFields({ order, editable }: { order: DemoOrder; editable: boolean }) {
  const t = useT()
  const missingDate = order.flags.includes('MISSING_DELIVERY_DATE')
  const missingAddress = order.flags.includes('MISSING_DELIVERY_ADDRESS')
  // A person still chooses: the CRM's site address is offered, never filled in by itself.
  const site = order.customer?.site ?? null
  return (
    <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
      <Field label={t.deliveryDate} missing={missingDate} hint={t.orderFlag.MISSING_DELIVERY_DATE}>
        {missingDate && editable ? (
          <InlineSave
            type="date"
            label={t.deliveryDate}
            onSave={(v) => actions.setDelivery(order.id, { date: v })}
          />
        ) : order.deliveryDate ? (
          <span>{deliveryDay(order.deliveryDate, t.locale)}</span>
        ) : (
          <span className="text-ink-3">{t.notGiven}</span>
        )}
      </Field>
      <DeliveryTimeField order={order} editable={editable} />
      <Field label={t.deliveryAddress} missing={missingAddress} hint={t.orderFlag.MISSING_DELIVERY_ADDRESS}>
        {missingAddress && editable ? (
          <>
            {site && (
              <Button className="mb-2 max-w-full" title={site.address} onClick={() => actions.setDelivery(order.id, { address: site.address })}>
                <MapPin className="size-4 shrink-0" strokeWidth={2} aria-hidden />
                <span className="truncate">{t.crm.useSite(site.name)}</span>
              </Button>
            )}
            <InlineSave
              type="text"
              label={t.deliveryAddress}
              placeholder={t.streetArea}
              onSave={(v) => actions.setDelivery(order.id, { address: v })}
            />
          </>
        ) : (
          (order.deliveryAddress ?? <span className="text-ink-3">{t.notGiven}</span>)
        )}
      </Field>
    </dl>
  )
}

/** Requested delivery window. Optional, so it never turns amber; editable any time while the order is a draft. */
function DeliveryTimeField({ order, editable }: { order: DemoOrder; editable: boolean }) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const shown = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  return (
    <Field label={t.deliveryTime} missing={false} hint="">
      {editing ? (
        <TimeWindowForm order={order} onDone={() => setEditing(false)} />
      ) : (
        <span className="flex items-center gap-1">
          {shown ? <span className="tabular-nums">{shown}</span> : <span className="text-ink-3">{t.anyTime}</span>}
          {editable && (
            <button
              type="button"
              aria-label={t.editDeliveryTime}
              onClick={() => setEditing(true)}
              className="-my-2 grid size-9 cursor-pointer place-items-center rounded-full text-ink-3 transition-[background-color,color,scale] duration-150 hover:bg-ink/[0.06] hover:text-ink active:scale-[0.96]"
            >
              <Pencil className="size-4" strokeWidth={2} aria-hidden />
            </button>
          )}
        </span>
      )}
    </Field>
  )
}

function TimeWindowForm({ order, onDone }: { order: DemoOrder; onDone: () => void }) {
  const t = useT()
  const [from, setFrom] = useState(order.deliveryTimeFrom ?? '')
  const [to, setTo] = useState(order.deliveryTimeTo ?? '')
  const backwards = Boolean(from && to && from >= to)
  const input =
    'h-10 min-w-0 flex-1 rounded-[var(--radius-inner)] bg-sheet px-3 tabular-nums shadow-[0_0_0_1px_var(--color-edge)] outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none'
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (backwards) return
        if (await actions.setDelivery(order.id, { timeFrom: from || null, timeTo: to || null })) onDone()
      }}
    >
      <div className="flex gap-2">
        <input type="time" aria-label={t.timeFrom} value={from} onChange={(e) => setFrom(e.target.value)} className={input} />
        <input type="time" aria-label={t.timeTo} value={to} onChange={(e) => setTo(e.target.value)} className={input} />
      </div>
      {backwards && <p className="text-sm text-bad">{t.timeOrder}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={backwards}>
          {t.save}
        </Button>
        <Button variant="ghost" onClick={onDone}>
          {t.cancel}
        </Button>
      </div>
    </form>
  )
}

function Field({ label, missing, hint, children }: { label: string; missing: boolean; hint: string; children: ReactNode }) {
  return (
    <div className={cx('rounded-[var(--radius-inner)]', missing && '-m-2 bg-amber-tint p-2')}>
      <dt className="text-[13px] font-medium text-ink-3">{label}</dt>
      {missing && <p className="mt-0.5 text-sm font-medium text-amber-ink">{hint}</p>}
      <dd className="mt-1">{children}</dd>
    </div>
  )
}

function InlineSave({
  type,
  label,
  placeholder,
  onSave,
}: {
  type: 'date' | 'text'
  label: string
  placeholder?: string
  onSave: (v: string) => void
}) {
  const t = useT()
  const [v, setV] = useState('')
  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (v.trim()) onSave(v.trim())
      }}
    >
      <input
        type={type}
        aria-label={label}
        value={v}
        placeholder={placeholder}
        onChange={(e) => setV(e.target.value)}
        className="h-10 min-w-0 flex-1 rounded-[var(--radius-inner)] bg-sheet px-3 shadow-[0_0_0_1px_var(--color-edge)] outline-none placeholder:text-ink-3 focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
      />
      <Button type="submit" disabled={!v.trim()}>
        {t.save}
      </Button>
    </form>
  )
}

function LineRow({
  order,
  line,
  editable,
  lit,
  setLit,
}: {
  order: DemoOrder
  line: OrderLine
  editable: boolean
  lit: boolean
  setLit: (id: string | null) => void
}) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const flagged = line.needsReview
  const human = lineHuman(line)
  const open = editable && (flagged || editing)

  return (
    <li
      className={cx(
        'rounded-[var(--radius-inner)] px-3 transition-[background-color,box-shadow] duration-150',
        flagged && 'my-1',
        flagged && (lit ? 'bg-amber-mark/60' : 'bg-amber-tint'),
        !flagged && lit && 'bg-ink/[0.05] shadow-[inset_0_0_0_1px_var(--color-ink)]',
      )}
      onMouseEnter={() => setLit(line.id)}
      onMouseLeave={() => setLit(null)}
      onFocusCapture={() => setLit(line.id)}
      onBlurCapture={() => setLit(null)}
    >
      <div className="grid grid-cols-[28px_minmax(0,1fr)_64px_40px] items-center gap-x-4 py-3 sm:grid-cols-[28px_minmax(0,1fr)_minmax(0,1.25fr)_64px_40px]">
        <span className="tabular-nums text-ink-3">{line.lineNo}</span>
        <span className="hidden min-w-0 truncate text-ink-2 sm:block">“{line.rawText}”</span>
        <span className="min-w-0">
          {line.product ? (
            <>
              <span className="line-clamp-2 font-medium">{line.product.nameSv}</span>
              <span className="block font-mono text-[13px] text-ink-3">{line.product.sku}</span>
            </>
          ) : (
            <span className="font-medium text-amber-ink">{t.notMatched}</span>
          )}
          <span className="block truncate text-sm text-ink-3 sm:hidden">“{line.rawText}”</span>
        </span>
        <span className={cx('text-right tabular-nums', line.qty == null && 'font-medium text-amber-ink')}>
          {line.qty ?? '?'}
          {line.unit && line.qty != null && <span className="block text-[13px] text-ink-3">{line.unit}</span>}
        </span>
        <span className="flex justify-end">
          {editable && !flagged && (
            <button
              type="button"
              aria-label={editing ? t.stopEditLine(line.lineNo) : t.editLine(line.lineNo)}
              aria-expanded={editing}
              onClick={() => setEditing((e) => !e)}
              className="grid size-10 cursor-pointer place-items-center rounded-full text-ink-3 transition-[background-color,color,scale] duration-150 hover:bg-ink/[0.06] hover:text-ink active:scale-[0.96]"
            >
              <Pencil className="size-4" strokeWidth={2} aria-hidden />
            </button>
          )}
          {flagged && <span className="mr-3 size-2 rounded-full bg-amber-dot" aria-label={t.needsReview} />}
        </span>
      </div>

      {human && !open && (
        <p className="-mt-1 flex items-center gap-1.5 pb-3 pl-[44px] text-sm text-ok">
          <Check className="size-4" strokeWidth={2} aria-hidden />
          {t.checkedBy(human.by)}
        </p>
      )}

      {editable && (
        // transitions-dev "Accordion": the decision panel grows open and folds away once confirmed.
        <div className="t-acc" data-open={open}>
          <div className="t-acc-panel">
            <div className="t-acc-panel-inner" inert={!open}>
              <Resolve
                order={order}
                line={line}
                onDone={() => setEditing(false)}
                onCancel={flagged ? undefined : () => setEditing(false)}
              />
            </div>
          </div>
        </div>
      )}
    </li>
  )
}

/** The decision a person makes about one line: pick the product, fix the quantity, confirm. */
function Resolve({
  order,
  line,
  onDone,
  onCancel,
}: {
  order: DemoOrder
  line: OrderLine
  onDone: () => void
  onCancel?: () => void
}) {
  const t = useT()
  const ai = lineAi(line)
  const candidates = ai?.candidates ?? []
  const needsProduct = line.flags.some((f) => f === 'AMBIGUOUS_MATCH' || f === 'NO_MATCH' || f === 'UNKNOWN_SKU')
  const [sku, setSku] = useState<string | null>(line.product?.sku ?? null)
  const [qty, setQty] = useState(line.qty?.toString() ?? '')
  const group = useId()
  const qtyNum = Number(qty)
  const valid = !!sku && Number.isInteger(qtyNum) && qtyNum > 0

  const others = CATALOG.filter((p) => !candidates.some((c) => c.sku === p.sku))

  return (
    <form
      className="flex flex-col gap-3 pb-4 sm:pl-[44px]"
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        actions.resolveLine(order.id, line.id, { sku, qty: qtyNum })
        onDone()
      }}
    >
      {line.flags.map((f) => (
        <p key={f} className="text-sm font-medium text-amber-ink">
          {t.lineFlag[f]}
        </p>
      ))}

      {(needsProduct || !line.needsReview) && (
        <fieldset className="flex min-w-0 flex-col gap-2">
          <legend className="sr-only">{t.productForLine(line.lineNo)}</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {candidates.map((c) => (
              <label
                key={c.sku}
                className={cx(
                  'flex cursor-pointer items-start gap-3 rounded-[var(--radius-inner)] bg-sheet px-3 py-2.5 transition-shadow duration-150',
                  sku === c.sku
                    ? 'shadow-[0_0_0_2px_var(--color-ink)]'
                    : 'shadow-[0_0_0_1px_var(--color-edge)] hover:shadow-[0_0_0_1px_var(--color-edge-strong)]',
                )}
              >
                <input
                  type="radio"
                  name={group}
                  value={c.sku}
                  checked={sku === c.sku}
                  onChange={() => setSku(c.sku)}
                  className="mt-1 size-4 accent-[var(--color-ink)]"
                />
                <span className="min-w-0">
                  <span className="block font-medium">{c.nameSv}</span>
                  <span className="block text-[13px] text-ink-3">
                    <span className="font-mono">{c.sku}</span> ·{' '}
                    <span className="tabular-nums">{t.textMatch(Math.round(c.score * 100))}</span>
                  </span>
                </span>
              </label>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-ink-2">
            <span className="shrink-0">{t.otherProduct}</span>
            <select
              value={candidates.some((c) => c.sku === sku) ? '' : (sku ?? '')}
              onChange={(e) => setSku(e.target.value || null)}
              className="h-9 min-w-0 flex-1 cursor-pointer rounded-[var(--radius-inner)] bg-sheet px-2 text-ink shadow-[0_0_0_1px_var(--color-edge)] outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
            >
              <option value="">{t.chooseOtherProduct}</option>
              {others.map((p) => (
                <option key={p.sku} value={p.sku}>
                  {p.nameSv} ({p.sku})
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          <span className="text-sm text-ink-2">{t.quantity}</span>
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={qty}
            autoFocus={line.qty == null}
            onChange={(e) => setQty(e.target.value)}
            className="h-10 w-24 rounded-[var(--radius-inner)] bg-sheet px-3 tabular-nums shadow-[0_0_0_1px_var(--color-edge)] outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
          />
        </label>
        <div className="ml-auto flex gap-2">
          {onCancel && (
            <Button variant="ghost" onClick={onCancel}>
              {t.cancel}
            </Button>
          )}
          <Button type="submit" disabled={!valid}>
            <Check className="size-4" strokeWidth={2} aria-hidden />
            {t.confirmLine}
          </Button>
        </div>
      </div>
    </form>
  )
}

// ---------- Decision bar ----------

function ActionBar({ order }: { order: DemoOrder }) {
  const t = useT()
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const open = openDecisions(order)
  const connector = t.connector[connectorOf(order.country)]

  if (order.status === 'REJECTED') {
    return (
      <Sheet className="px-5 py-4" aria-label={t.decision}>
        <p className="font-medium text-bad">{t.rejected}</p>
        {order.rejectReason && <p className="mt-0.5 text-ink-2">{order.rejectReason}</p>}
      </Sheet>
    )
  }
  if (order.status !== 'DRAFT') {
    // Green only when a person approved it. Structured orders arrive approved, so they stay neutral.
    const structured = order.channel === 'WEBSHOP' || order.channel === 'EDI'
    return (
      <Sheet className="flex items-center gap-2 px-5 py-4" aria-label={t.decision}>
        {!structured && <Check className="size-5 text-ok" strokeWidth={2} aria-hidden />}
        <p>
          <span className={cx('font-medium', !structured && 'text-ok')}>{t.status[order.status]}.</span>{' '}
          <span className="text-ink-2">
            {structured ? t.structuredArrived : connector}
          </span>
        </p>
      </Sheet>
    )
  }

  const approve = async () => {
    const exported = await actions.approve(order.id)
    if (!exported) return // API refused (e.g. a line has no product): error toast shown
    // The approval stands when the ERP is down (D-015), so the toast must not say the order went there (D-028).
    if (exported.error) showToast(t.approvedNotInErpToast(orderNo(order.id)), t.erpDidNotAnswer(t.connectorName[exported.connector]), 'warning')
    else showToast(t.approvedToast(orderNo(order.id)), connector)
    navigate({ name: 'inbox' })
  }

  return (
    <div
      className="z-20 rounded-[var(--radius-sheet)] bg-sheet px-5 py-4 shadow-[var(--shadow-float)] sm:sticky sm:bottom-4"
      aria-label={t.decision}
    >
      {rejecting ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (reason.trim().length < 5) return
            if (!(await actions.reject(order.id, reason.trim()))) return
            showToast(t.rejectedToast(orderNo(order.id)), reason.trim(), 'rejected')
            navigate({ name: 'inbox' })
          }}
        >
          <label htmlFor="reject-reason" className="font-medium">
            {t.whyReject}
          </label>
          <input
            id="reject-reason"
            autoFocus
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setRejecting(false)}
            placeholder={t.rejectPlaceholder}
            className="h-11 rounded-[var(--radius-inner)] bg-ground px-3 outline-none placeholder:text-ink-3 focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
          />
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-ink-3">{t.customerNotTold}</p>
            <div className="flex gap-2">
              <Button variant="ghost" onClick={() => setRejecting(false)}>
                {t.cancel}
              </Button>
              <Button variant="danger" type="submit" disabled={reason.trim().length < 5}>
                {t.rejectOrder}
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
          <div className="min-w-0 sm:flex-1">
            <Swap swapKey={open > 0 ? 'open' : 'clear'}>
              {open > 0 ? (
                <span className="inline-flex items-center gap-2 font-medium text-amber-ink">
                  <span className="size-2 rounded-full bg-amber-dot" aria-hidden />
                  <PopNumber id={`decisions-${order.id}`} value={open} /> {t.decisionsOpen(open)}
                </span>
              ) : (
                <span className="font-medium">{t.noOpenDecisions}</span>
              )}
            </Swap>
            <span className="block text-sm text-ink-3">
              <Swap swapKey={open > 0 ? 'open' : 'clear'}>
                {open > 0 ? t.approveUnlocks : `${whoChecked(order, t)}. ${connector}.`}
              </Swap>
            </span>
          </div>
          <div className="flex gap-2 *:flex-1 sm:*:flex-none">
            <Button onClick={() => setRejecting(true)}>{t.reject}</Button>
            <Button variant="primary" disabled={open > 0} onClick={approve} className="sm:min-w-[132px]">
              {t.approveOrder}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

