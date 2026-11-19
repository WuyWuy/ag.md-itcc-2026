import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  ClosePickingRequest,
  SCAN_FEEDBACK,
  ScanRequest,
  type Country,
  type CountryConfig,
  type Order,
  type OrderLine,
  type ScanResult,
} from '@agmd/shared'
import { ArrowLeft, Check, ChevronRight, CircleX, Repeat, VideoOff, type LucideIcon } from 'lucide-react'
import { ListRowsSkeleton, OrderFailed, OrderSkeleton, OrdersFailed, StaleNotice } from '../components/LoadStates'
import { Button, cx, Sheet, showToast } from '../components/ui'
import { CATALOG } from '../data/demo'
import { actions, useStore, type MissingLine } from '../data/store'
import { giveFeedback, useAudioUnlock } from '../lib/feedback'
import { deliveryDay, deliveryWindow } from '../lib/format'
import { useT } from '../lib/i18n'
import { loadView } from '../lib/ordersLoad'
import { href, navigate } from '../lib/router'
import { ApiRequestError } from '../lib/api'
import { useBarcodeCamera } from '../lib/useBarcodeCamera'

// CP2 on the picker's phone: one hand, a noisy warehouse, often not looking at the screen.
// Counts always come from the API. This screen only shows them and warns the picker (D-006, D-013).

/** "1042" for demo orders. Orders from intake have a long generated id, so a phone shows only its end. */
export const orderNo = (id: string) => id.replace(/^ord_/, '').slice(-6)

/** Same rule as the API (apps/api/src/modules/picking/logic.ts): only barcoded lines with a quantity are counted. */
export const isCounted = (l: OrderLine) => Boolean(l.product?.barcoded && l.product.ean && l.qty && l.qty > 0)

function progressOf(order: Order) {
  const counted = order.lines.filter(isCounted)
  return {
    picked: counted.reduce((n, l) => n + Math.min(l.pickedQty, l.qty!), 0),
    ordered: counted.reduce((n, l) => n + l.qty!, 0),
  }
}

const pickable = (o: Order) => o.status === 'APPROVED' || o.status === 'PICKING'

/** From the live country settings (GET /api/country-config); the defaults until the API answers. */
const cp2On = (configs: CountryConfig[], country: Country) =>
  configs.find((c) => c.country === country)?.enabledCheckpoints.includes('CP2') ?? false

function PickingOff({ country }: { country: Country }) {
  const t = useT()
  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.pickList}</h1>
      <Sheet className="mt-6 p-6">
        <h2 className="text-lg font-semibold">{t.pickOffTitle(t.country[country])}</h2>
        <p className="mt-2 text-ink-2">{t.pickOffBody(t.country[country])}</p>
      </Sheet>
    </main>
  )
}

// ---------- Pick list ----------

const POLL_MS = 5000

export function PickList() {
  const { orders, country, configs, loaded, loadFailure } = useStore()
  const t = useT()
  const pickingOn = cp2On(configs, country)

  // Anna approves on her laptop while Johan's phone sits on this list, so no focus event ever fires here.
  useEffect(() => {
    void actions.reload()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void actions.reload()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [])

  if (!pickingOn) return <PickingOff country={country} />

  // Started orders first, then whatever has to leave soonest.
  const queue = orders
    .filter((o) => o.country === country && pickable(o))
    .sort(
      (a, b) =>
        Number(b.status === 'PICKING') - Number(a.status === 'PICKING') ||
        (a.deliveryDate ?? '9999').localeCompare(b.deliveryDate ?? '9999') ||
        a.createdAt.localeCompare(b.createdAt),
    )
  const view = loadView(queue.length > 0, { loaded, loadFailure })

  return (
    <main className="mx-auto max-w-2xl touch-pan-y touch-pinch-zoom px-4 py-6 select-none [-webkit-touch-callout:none] sm:px-6 sm:py-10">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.pickList}</h1>
      {queue.length > 0 && <p className="mt-1 text-ink-2">{t.toPick(queue.length)}</p>}

      {view === 'stale' && <StaleNotice about="orders" phone className="mt-5" />}
      {view === 'failed' && loadFailure ? (
        <OrdersFailed failure={loadFailure} phone className="mt-5" />
      ) : (
        <Sheet className={cx('overflow-hidden', view === 'stale' ? 'mt-3' : 'mt-5')} aria-label={t.pickList} aria-busy={view === 'loading'}>
          {view === 'loading' && <ListRowsSkeleton />}
          {view === 'none' && <p className="px-5 py-12 text-center text-ink-2">{t.nothingToPick}</p>}
          {queue.length > 0 && (
            <ul role="list">
              {queue.map((o) => (
                <PickRow key={o.id} order={o} />
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </main>
  )
}

function PickRow({ order }: { order: Order }) {
  const t = useT()
  const [name] = (order.customerRef ?? t.unknownSender).split(', ')
  const { picked, ordered } = progressOf(order)
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  const started = order.status === 'PICKING'
  return (
    <li className="border-b border-line last:border-b-0">
      <a
        href={href({ name: 'picking', orderId: order.id })}
        className="group flex min-h-[72px] items-center gap-3 px-5 py-3 transition-colors duration-150 hover:bg-hover focus-visible:bg-hover focus-visible:outline-offset-[-2px]"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{name}</span>
          <span className="block text-sm text-ink-3">
            {t.orderNo(orderNo(order.id))}
            {order.deliveryDate && ` · ${deliveryDay(order.deliveryDate, t.locale)}`}
            {slot && ` · ${slot}`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-medium tabular-nums">{started ? `${picked}/${ordered}` : t.itemCount(ordered)}</span>
          <span className="block text-sm text-ink-3">{started ? t.status.PICKING : t.notStarted}</span>
        </span>
        <ChevronRight
          className="size-5 shrink-0 text-ink-3 transition-[translate,color] duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
          strokeWidth={1.75}
          aria-hidden
        />
      </a>
    </li>
  )
}

// ---------- One order ----------

export function Picking({ orderId }: { orderId: string }) {
  const { orders, configs, loaded, loadFailure } = useStore()
  const t = useT()
  const order = orders.find((o) => o.id === orderId)
  const view = loadView(Boolean(order), { loaded, loadFailure })
  const page = { backHref: href({ name: 'pick' }), backLabel: t.pickList }

  if (view === 'loading') return <OrderSkeleton {...page} />
  if (view === 'failed' && loadFailure) return <OrderFailed failure={loadFailure} {...page} />
  // A direct link to an order in a country without CP2 (an SE order left in PICKING) gets no scan screen.
  // The API refuses its scans and close too (409 CHECKPOINT_DISABLED).
  if (order && !cp2On(configs, order.country)) return <PickingOff country={order.country} />
  if (!order || !pickable(order)) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <h1 className="text-2xl font-semibold">{order ? t.notPickableTitle(t.status[order.status]) : t.orderNotFound}</h1>
        <p className="mt-2 text-ink-2">
          {order ? t.notPickableBody : t.maybeRemoved}{' '}
          <a href={href({ name: 'pick' })} className="underline underline-offset-4">
            {t.backToPickList}
          </a>
        </p>
        <StaleNotice about="order" phone className="mt-4" />
      </main>
    )
  }
  return <PickingOrder key={order.id} order={order} />
}

type LastScan = {
  id: number // a new id replays the flash, even for the same result twice in a row
  result: ScanResult | 'INVALID' | 'NOT_SENT'
  code: string
  lineId: string | null
  detail: string | null
}

const colorOf = (result: LastScan['result']) =>
  result === 'INVALID' || result === 'NOT_SENT' ? 'red' : SCAN_FEEDBACK[result].color

function PickingOrder({ order }: { order: Order }) {
  const t = useT()
  const [last, setLast] = useState<LastScan | null>(null)
  const [flashedId, setFlashedId] = useState(0)
  const [missing, setMissing] = useState<MissingLine[] | null>(null)
  const [closing, setClosing] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef(Promise.resolve()) // scans go out one at a time, so results and beeps stay in scan order
  const scanCount = useRef(0)

  useAudioUnlock()

  const report = (scan: Omit<LastScan, 'id'>, feedback: ScanResult) => {
    giveFeedback(feedback)
    scanCount.current += 1
    setLast({ ...scan, id: scanCount.current })
  }

  const submit = (code: string) => {
    if (!ScanRequest.shape.code.safeParse(code).success) {
      report({ result: 'INVALID', code, lineId: null, detail: null }, 'WRONG_ITEM')
      return
    }
    pending.current = pending.current.then(async () => {
      try {
        const res = await actions.scan(order.id, code)
        report({ result: res.result, code, lineId: res.line?.id ?? null, detail: null }, res.result)
      } catch (err) {
        // Whatever went wrong, nothing was counted, and the picker must hear that.
        const refused = err instanceof ApiRequestError && err.code !== 'NETWORK'
        report({ result: 'NOT_SENT', code, lineId: null, detail: refused ? err.message : null }, 'WRONG_ITEM')
        if (refused) void actions.reload() // e.g. someone else closed this order
      }
    })
  }

  const camera = useBarcodeCamera((code) => {
    if (!missing) submit(code)
  })

  const startScanning = () => {
    camera.start()
    if (order.status === 'APPROVED') void actions.startPicking(order.id)
  }

  // A hand scanner types into whatever has focus. Sending its digits to the code field means no one has to tap it first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!/^\d$/.test(e.key) || e.metaKey || e.ctrlKey || e.altKey) return
      if (document.querySelector('dialog[open]')) return
      const el = document.activeElement
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return
      input.current?.focus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onSubmitCode = (e: FormEvent) => {
    e.preventDefault()
    const code = input.current?.value.trim()
    if (!code) return
    input.current!.value = ''
    submit(code)
  }

  const finished = (reason?: string) => {
    showToast(t.pickedToast(orderNo(order.id)), reason ? t.closedShort(reason) : t.allCounted)
    navigate({ name: 'pick' })
  }

  const close = async () => {
    setClosing(true)
    await pending.current // a scan still on its way counts before the order closes
    const outcome = await actions.closePicking(order.id)
    setClosing(false)
    if (outcome.kind === 'blocked') setMissing(outcome.missing)
    if (outcome.kind === 'closed') finished()
  }

  const { picked, ordered } = progressOf(order)
  const complete = picked >= ordered
  const [name] = (order.customerRef ?? t.unknownSender).split(', ')
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)

  return (
    // A thumb resting on the screen must not select text or open the iPhone's copy menu, and the page only scrolls up and down.
    <main className="mx-auto max-w-xl touch-pan-y touch-pinch-zoom px-4 pt-3 pb-4 select-none [-webkit-touch-callout:none] sm:px-6">
      <a
        href={href({ name: 'pick' })}
        className="-mt-1 -ml-2 inline-flex h-12 touch-manipulation items-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink-2 transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
        {t.pickList}
      </a>
      <div className="-mt-1 flex flex-wrap items-baseline gap-x-2.5">
        <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">{name}</h1>
        <p className="text-sm text-ink-2">
          {t.orderNo(orderNo(order.id))}
          {order.deliveryDate && ` · ${deliveryDay(order.deliveryDate, t.locale)}`}
          {slot && ` · ${slot}`}
        </p>
      </div>

      <StaleNotice about="order" phone className="mt-3" />

      <Sheet className="mt-3 overflow-hidden">
        <ScanReadout order={order} last={last} />
        <Viewfinder camera={camera} onStart={startScanning} />
        <form className="flex gap-2 p-3" onSubmit={onSubmitCode}>
          <label className="min-w-0 flex-1">
            <span className="sr-only">{t.scanLabel}</span>
            {/* 16px: iPhone Safari zooms the whole page when a smaller field takes focus. */}
            <input
              ref={input}
              inputMode="numeric"
              autoComplete="off"
              enterKeyHint="go"
              placeholder={t.scanPlaceholder}
              className="h-12 w-full rounded-[var(--radius-inner)] bg-ground px-3 font-mono text-[16px] outline-none select-text placeholder:font-sans placeholder:text-ink-3 focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
            />
          </label>
          <Button type="submit" className="h-12! touch-manipulation px-5">
            {t.countCode}
          </Button>
        </form>
      </Sheet>

      <Sheet className="mt-3" aria-label={t.lines}>
        <ul role="list" className="p-2">
          {order.lines.map((l) => (
            <PickLine key={l.id} line={l} lit={last?.lineId === l.id} />
          ))}
        </ul>
      </Sheet>

      <div className="sticky bottom-3 z-20 mt-3 flex items-center gap-3 rounded-[var(--radius-sheet)] bg-sheet py-3 pr-3 pl-5 shadow-[var(--shadow-float)]">
        <p className="min-w-0 flex-1 text-sm leading-tight text-ink-3">
          <span className="block text-2xl leading-tight font-semibold text-ink tabular-nums">
            {picked}/{ordered}
          </span>
          {t.itemsPicked}
        </p>
        {/* Stays enabled while short: the tap goes to the API, which refuses it and logs the attempt for the KPI. */}
        <Button
          variant={complete ? 'primary' : 'secondary'}
          disabled={closing}
          onClick={() => void close()}
          className="h-12! touch-manipulation px-6"
        >
          {complete && <Check className="size-[18px]" strokeWidth={2} aria-hidden />}
          {t.closeOrder}
        </Button>
      </div>

      {/* Leaves the page when it ends: iPhone Safari tints its toolbar from a fixed element at the screen edge, even a transparent one. */}
      {last && last.id !== flashedId && (
        <div
          key={last.id}
          className="scan-flash"
          data-color={colorOf(last.result)}
          aria-hidden
          onAnimationEnd={() => setFlashedId(last.id)}
        />
      )}
      {missing && <CloseBlocked order={order} missing={missing} onDismiss={() => setMissing(null)} onClosed={finished} />}
    </main>
  )
}

// ---------- What the last scan did ----------

const TONE: Record<'green' | 'red' | 'orange', { wash: string; ink: string; Icon: LucideIcon }> = {
  green: { wash: '', ink: 'text-ok', Icon: Check },
  red: { wash: 'bg-bad-tint', ink: 'text-bad', Icon: CircleX },
  orange: { wash: 'bg-dup-tint', ink: 'text-dup-ink', Icon: Repeat },
}

function Count({ picked, ordered }: { picked: number; ordered: number }) {
  return (
    <p className="mt-0.5 text-[4.5rem] leading-none font-semibold tracking-[-0.03em] tabular-nums">
      <span className={cx(picked >= ordered && 'text-ok')}>{picked}</span>
      <span className="text-ink-3">/{ordered}</span>
    </p>
  )
}

/** The colour stays after the flash has faded, so a picker who looks up late still sees what happened. */
function ScanReadout({ order, last }: { order: Order; last: LastScan | null }) {
  const t = useT()
  const line = last?.lineId ? (order.lines.find((l) => l.id === last.lineId) ?? null) : null
  const tone = last && TONE[colorOf(last.result)]

  const subject =
    line?.product?.nameSv ??
    (last?.result === 'WRONG_ITEM' ? (CATALOG.find((p) => p.ean === last.code)?.nameSv ?? last.code) : null)
  const explanation =
    last?.result === 'WRONG_ITEM'
      ? t.notInOrder
      : last?.result === 'INVALID'
        ? t.barcodeDigits
        : last?.result === 'NOT_SENT'
          ? (last.detail ?? t.scanNotSent)
          : null

  return (
    <div role="status" className={cx('min-h-[10rem] px-5 pt-4 pb-5', tone?.wash)}>
      {!last || !tone ? (
        <>
          <p className="text-ink-2">{t.scanFirstItem}</p>
          <p className="mt-1 text-lg leading-snug font-semibold">&nbsp;</p>
          <Count {...progressOf(order)} />
        </>
      ) : (
        <>
          <p className={cx('flex items-center gap-1.5 font-medium', tone.ink)}>
            <tone.Icon className="size-[18px] shrink-0" strokeWidth={2} aria-hidden />
            {t.scanHeadline[last.result]}
          </p>
          {subject && <p className="mt-1 text-lg leading-snug font-semibold">{subject}</p>}
          {line?.qty != null ? (
            <Count picked={line.pickedQty} ordered={line.qty} />
          ) : (
            <p className="mt-1 text-[22px] leading-snug font-semibold tracking-[-0.01em]">{explanation}</p>
          )}
        </>
      )}
    </div>
  )
}

// ---------- Camera ----------

function Viewfinder({ camera, onStart }: { camera: ReturnType<typeof useBarcodeCamera>; onStart: () => void }) {
  const t = useT()
  const { status } = camera
  const problem = status === 'insecure' || status === 'denied' || status === 'none' || status === 'failed'
  return (
    <div className="relative h-[26dvh] min-h-44 bg-ground">
      {/* Mounted and visible from the moment the camera opens: Safari can refuse to play a video it cannot see. */}
      <video
        ref={camera.video}
        muted
        playsInline
        aria-hidden
        className={cx('absolute inset-0 size-full bg-viewfinder object-cover', status !== 'on' && status !== 'starting' && 'invisible')}
      />
      {status === 'on' && (
        <>
          <span className="scan-guide" aria-hidden />
          <button
            type="button"
            aria-label={t.stopCamera}
            onClick={camera.stop}
            className="absolute top-1 right-1 grid size-12 cursor-pointer touch-manipulation place-items-center rounded-full bg-viewfinder/60 text-on-viewfinder transition-[scale] duration-150 active:scale-[0.96]"
          >
            <VideoOff className="size-5" strokeWidth={2} aria-hidden />
          </button>
        </>
      )}
      {status === 'starting' && (
        <p className="absolute inset-0 grid place-items-center font-medium text-on-viewfinder">{t.openingCamera}</p>
      )}
      {(status === 'off' || problem) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
          <Button variant={problem ? 'secondary' : 'primary'} onClick={onStart} className="h-12! touch-manipulation px-6">
            {problem ? t.tryAgain : t.startScanning}
          </Button>
          <p className="max-w-[34ch] text-sm text-ink-2">{problem ? t.cameraProblem[status] : t.startScanningHint}</p>
        </div>
      )}
    </div>
  )
}

// ---------- Lines ----------

function PickLine({ line, lit }: { line: OrderLine; lit: boolean }) {
  const t = useT()
  const counted = isCounted(line)
  const done = counted && line.pickedQty >= line.qty!
  return (
    <li
      className={cx(
        'flex min-h-14 items-center gap-3 rounded-[var(--radius-inner)] px-3 py-2 transition-colors duration-150',
        lit && 'bg-ink/[0.05]',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-medium">{line.product?.nameSv ?? line.rawText}</span>
        {line.product && <span className="block font-mono text-[13px] text-ink-3">{line.product.sku}</span>}
      </span>
      {counted ? (
        <span className={cx('flex shrink-0 items-center gap-1 text-xl font-semibold tabular-nums', done && 'text-ok')}>
          {done && <Check className="size-5" strokeWidth={2.5} aria-hidden />}
          {line.pickedQty}/{line.qty}
        </span>
      ) : (
        <span className="shrink-0 text-right text-sm text-ink-3">{t.noBarcode}</span>
      )}
    </li>
  )
}

// ---------- Blocked close and override ----------

type DialogState = 'closed' | 'open' | 'closing'
const DIALOG_CLOSE_MS = 150

function CloseBlocked({
  order,
  missing,
  onDismiss,
  onClosed,
}: {
  order: Order
  missing: MissingLine[]
  onDismiss: () => void
  onClosed: (reason: string) => void
}) {
  const t = useT()
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const [state, setState] = useState<DialogState>('closed')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const valid = ClosePickingRequest.shape.override.safeParse({ reason }).success
  const short = missing.reduce((n, m) => n + (m.ordered - m.picked), 0)

  useEffect(() => {
    dialog.current?.showModal()
    // Focus on the title, not the field: on a phone a focused field opens the keyboard over the list of missing items.
    title.current?.focus()
    const frame = requestAnimationFrame(() => setState('open'))
    return () => cancelAnimationFrame(frame)
  }, [])

  const dismiss = () => {
    setState('closing')
    window.setTimeout(onDismiss, DIALOG_CLOSE_MS)
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid || saving) return
    setSaving(true)
    const text = reason.trim()
    const outcome = await actions.closePicking(order.id, text)
    setSaving(false)
    if (outcome.kind === 'closed') onClosed(text)
  }

  return (
    <dialog
      ref={dialog}
      className="settings-dialog"
      data-state={state}
      aria-labelledby="close-blocked-title"
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
    >
      {/* Top-aligned on phones, so the keyboard opens below the buttons instead of over them. */}
      <div className="flex min-h-full items-start justify-center p-4 sm:items-center">
        <form
          onSubmit={(e) => void submit(e)}
          className={cx(
            't-modal w-full max-w-[520px] rounded-[var(--radius-sheet)] bg-sheet p-5 text-ink shadow-[var(--shadow-float)]',
            state === 'open' && 'is-open',
            state === 'closing' && 'is-closing',
          )}
        >
          <h2 ref={title} id="close-blocked-title" tabIndex={-1} className="text-xl font-semibold tracking-[-0.01em] outline-none">
            {t.orderNotClosed}
          </h2>
          <p className="mt-1 flex items-center gap-2 font-medium text-amber-ink">
            <span className="size-2 shrink-0 rounded-full bg-amber-dot" aria-hidden />
            {t.stillMissing(short)}
          </p>

          <ul role="list" className="mt-3 flex flex-col gap-1">
            {missing.map((m) => {
              const line = order.lines.find((l) => l.id === m.lineId)
              return (
                <li
                  key={m.lineId}
                  className="flex items-center gap-3 rounded-[var(--radius-inner)] bg-amber-tint px-3 py-2.5"
                >
                  <span className="min-w-0 flex-1 leading-snug font-medium">{line?.product?.nameSv ?? line?.rawText}</span>
                  <span className="shrink-0 text-xl font-semibold text-amber-ink tabular-nums">
                    {m.picked}/{m.ordered}
                  </span>
                </li>
              )
            })}
          </ul>

          <label htmlFor="override-reason" className="mt-4 block font-medium">
            {t.overrideLabel}
          </label>
          {/* 16px: iPhone Safari zooms the whole page when a smaller field takes focus. */}
          <textarea
            id="override-reason"
            rows={2}
            maxLength={500}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={t.overridePlaceholder}
            className="mt-1.5 w-full resize-none rounded-[var(--radius-inner)] bg-ground px-3 py-2.5 text-[16px] leading-snug outline-none select-text placeholder:text-ink-3 focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
          />
          <p className="mt-1 text-sm text-ink-3">{t.overrideHint}</p>

          <div className="mt-4 flex flex-col gap-2 sm:flex-row-reverse">
            <Button type="submit" variant="primary" disabled={!valid || saving} className="h-12! touch-manipulation px-5 sm:flex-1">
              {t.closeWithReason}
            </Button>
            <Button onClick={dismiss} className="h-12! touch-manipulation px-5 sm:flex-1">
              {t.keepScanning}
            </Button>
          </div>
        </form>
      </div>
    </dialog>
  )
}
