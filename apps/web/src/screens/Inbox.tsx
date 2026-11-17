import { useEffect, useRef, useState, type DragEvent } from 'react'
import type { OrderStatus } from '@agmd/shared'
import { Check, ChevronRight, ClipboardPaste, Upload } from 'lucide-react'
import { ChannelLabel, channelOf } from '../components/Channel'
import { OrdersFailed, StaleNotice, TableRowsSkeleton } from '../components/LoadStates'
import { Button, cx, PopNumber, SegmentedTabs, Sheet } from '../components/ui'
import type { DemoOrder } from '../data/demo'
import { actions, openDecisions, useStore, type Incoming } from '../data/store'
import { deliveryDay, deliveryWindow, received } from '../lib/format'
import { useT, type Dict } from '../lib/i18n'
import { loadView } from '../lib/ordersLoad'
import { href } from '../lib/router'
import { ManualEntry } from './ManualEntry'

type Filter = 'review' | 'approved' | 'rejected' | 'all'

const IN_FILTER: Record<Filter, (s: OrderStatus) => boolean> = {
  review: (s) => s === 'DRAFT',
  approved: (s) => s !== 'DRAFT' && s !== 'REJECTED',
  rejected: (s) => s === 'REJECTED',
  all: () => true,
}

const GRID = 'grid grid-cols-[minmax(0,1fr)_auto_20px] md:grid-cols-[minmax(0,2.2fr)_110px_48px_minmax(0,1.3fr)_120px_110px_20px] items-center gap-x-4 md:gap-x-6'

export function Inbox() {
  const { orders, incoming, country, configs, manualOffer, loaded, loadFailure } = useStore()
  const t = useT()
  const [filter, setFilter] = useState<Filter>('review')
  const config = configs.find((c) => c.country === country)
  const intakeOn = config?.enabledCheckpoints.includes('CP1')
  const aiOn = config?.aiEnabled
  const offer = manualOffer?.country === country ? manualOffer : null

  const mine = orders.filter((o) => o.country === country)
  const reading = incoming.filter((i) => i.country === country)
  const shown = mine.filter((o) => IN_FILTER[filter](o.status))
  const toReview = mine.filter((o) => o.status === 'DRAFT')
  const needYou = toReview.filter((o) => openDecisions(o) > 0).length
  const view = loadView(shown.length > 0, { loaded, loadFailure })
  const readingHere = filter === 'review' ? reading : []
  // "No open decisions" and a count of 0 are claims about the orders, so they wait for a load that worked.
  const settled = loaded && !loadFailure

  if (!intakeOn) {
    return (
      <main className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em]">{t.inbox}</h1>
        <Sheet className="mt-6 max-w-2xl p-8">
          <h2 className="text-lg font-semibold">{t.intakeOffTitle(t.country[country])}</h2>
          <p className="mt-2 text-ink-2">{t.intakeOffBody(t.country[country])}</p>
        </Sheet>
        {!aiOn && <ManualEntry note={t.manualNoteNoReview} />}
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.inbox}</h1>
          <p className="mt-1 min-h-[1.5em] text-ink-2">
            {needYou > 0 ? (
              <>
                <span className="font-medium text-amber-ink">
                  <PopNumber id="inbox-need-you" value={needYou} /> {t.orderNoun(needYou)}
                </span>{' '}
                {t.needsDecision(needYou)}
              </>
            ) : settled ? (
              t.noOpenDecisions
            ) : !loaded && !loadFailure ? (
              <span className="t-skel-bar mt-1 h-4 w-44" aria-hidden />
            ) : null}
            {(needYou > 0 || settled) && toReview.length > needYou && t.readyCount(toReview.length - needYou)}
          </p>
        </div>
        <SegmentedTabs<Filter>
          label={t.filterLabel}
          value={filter}
          onChange={setFilter}
          options={[
            {
              value: 'review',
              label: (
                <>
                  {t.filter.review}{' '}
                  {(settled || toReview.length > 0) && (
                    <span className="text-ink-3">
                      <PopNumber id="inbox-to-review" value={toReview.length} />
                    </span>
                  )}
                </>
              ),
            },
            { value: 'approved', label: t.filter.approved },
            { value: 'rejected', label: t.filter.rejected },
            { value: 'all', label: t.filter.all },
          ]}
        />
      </div>

      {offer ? (
        <ManualEntry note={t.manualNoteAiFailed(offer.label)} message={offer.message} onCancel={actions.dismissManualOffer} />
      ) : aiOn ? (
        <Intake />
      ) : (
        <ManualEntry note={t.manualNoteAiOff(t.country[country])} />
      )}

      {view === 'stale' && <StaleNotice about="orders" className="mt-4" />}
      {view === 'failed' && loadFailure && <OrdersFailed failure={loadFailure} className="mt-4" />}

      {(view !== 'failed' || readingHere.length > 0) && (
        <Sheet className="mt-4 overflow-hidden" aria-label={t.orders} aria-busy={view === 'loading'}>
          <div className={cx(GRID, 'hidden border-b border-line px-5 py-3 text-[13px] font-medium text-ink-3 md:grid')}>
            <span>{t.col.customer}</span>
            <span>{t.col.channel}</span>
            <span className="text-right">{t.col.lines}</span>
            <span>{t.col.check}</span>
            <span>{t.col.delivery}</span>
            <span>{t.col.received}</span>
            <span />
          </div>
          <ul role="list">
            {readingHere.map((i) => (
              <ReadingRow key={i.id} item={i} />
            ))}
            {shown.map((o) => (
              <OrderRow key={o.id} order={o} />
            ))}
          </ul>
          {view === 'loading' && <TableRowsSkeleton grid={GRID} />}
          {view === 'none' && readingHere.length === 0 && <p className="px-5 py-12 text-center text-ink-2">{t.empty[filter]}</p>}
        </Sheet>
      )}
    </main>
  )
}

function splitCustomer(ref: string | null, t: Dict) {
  if (!ref) return { name: t.unknownSender, org: null }
  const [name, ...rest] = ref.split(', ')
  return { name: name!, org: rest.join(', ') || null }
}

/**
 * Second line of a row. With a CRM in the country: the company and site it knows, or "Unknown customer".
 * Without one (DK, NO): the company the message gave, else the channel, as before.
 */
function customerLine(order: DemoOrder, name: string, org: string | null, t: Dict) {
  const crm = order.customer
  if (!crm) return org ?? t.channel[channelOf(order.source).key]
  if (!crm.customer) return t.crm.unknown
  const company = crm.customer.company ?? org
  // A webshop or EDI order names only the company, which is already the first line.
  return [company === name ? null : company, crm.site?.name].filter(Boolean).join(' · ') || t.channel[channelOf(order.source).key]
}

function CheckCell({ order }: { order: DemoOrder }) {
  const t = useT()
  const open = openDecisions(order)
  if (order.status === 'REJECTED') return <span className="text-bad">{t.status.REJECTED}</span>
  if (order.status !== 'DRAFT' && (order.channel === 'WEBSHOP' || order.channel === 'EDI'))
    return <span className="text-ink-2">{t.noReviewNeeded(t.status[order.status])}</span>
  if (order.status !== 'DRAFT')
    return (
      <span className="inline-flex items-center gap-1.5 text-ok">
        <Check className="size-4" strokeWidth={2} aria-hidden />
        {t.status[order.status]}
      </span>
    )
  if (open > 0)
    return (
      <span className="inline-flex items-center gap-2 font-medium text-amber-ink">
        <span className="size-2 rounded-full bg-amber-dot" aria-hidden />
        {t.toCheck(open)}
      </span>
    )
  return <span className="text-ink-2">{t.readyToApprove}</span>
}

function OrderRow({ order }: { order: DemoOrder }) {
  const t = useT()
  const { name, org } = splitCustomer(order.customerRef, t)
  const open = order.status === 'DRAFT' && openDecisions(order) > 0
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  return (
    <li className="border-b border-line last:border-b-0">
      <a
        href={href({ name: 'review', orderId: order.id })}
        className={cx(
          GRID,
          'group min-h-[64px] px-5 py-3 transition-colors duration-150 hover:bg-hover focus-visible:bg-hover focus-visible:outline-offset-[-2px]',
        )}
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{name}</span>
          <span className="block text-sm text-ink-3 md:truncate">{customerLine(order, name, org, t)}</span>
        </span>
        <span className="hidden md:block">
          <ChannelLabel source={order.source} />
        </span>
        <span className="hidden text-right tabular-nums text-ink-2 md:block">{order.lines.length}</span>
        <span className={cx('text-sm md:text-[15px]', open && 'justify-self-start')}>
          <CheckCell order={order} />
        </span>
        <span className="hidden md:block">
          {order.deliveryDate ? (
            <span>
              {deliveryDay(order.deliveryDate, t.locale)}
              {slot && <span className="block text-sm text-ink-3 tabular-nums">{slot}</span>}
            </span>
          ) : (
            <span className="text-ink-3">{t.notGiven}</span>
          )}
        </span>
        <span className="hidden text-ink-2 md:block">{received(order.createdAt, order.country, t.locale, t.yesterday)}</span>
        <ChevronRight
          className="size-5 text-ink-3 transition-[translate,color] duration-150 group-hover:translate-x-0.5 group-hover:text-ink"
          strokeWidth={1.75}
          aria-hidden
        />
      </a>
    </li>
  )
}

function ReadingRow({ item }: { item: Incoming }) {
  const t = useT()
  const text = t.reading[item.kind === 'photo' ? 'photo' : item.kind === 'email' ? 'email' : 'sms']
  return (
    <li className="border-b border-line">
      <div className={cx(GRID, 'min-h-[64px] px-5 py-3')}>
        <span className="min-w-0">
          <span className="t-shimmer font-medium" data-text={text}>
            {text}
          </span>
          <span className="block truncate text-sm text-ink-3">{item.label}</span>
        </span>
        <span className="hidden md:block" />
        <span className="hidden md:block" />
        <span className="text-sm text-ink-3 md:text-[15px]">{t.draftingLines}</span>
        <span className="hidden md:block" />
        <span className="hidden md:block" />
        <span />
      </div>
    </li>
  )
}

function Intake() {
  const t = useT()
  const [mode, setMode] = useState<'idle' | 'paste'>('idle')
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const depth = useRef(0)

  const takeFile = (file: File) => {
    const sentAt = new Date().toISOString()
    if (file.type.startsWith('image/')) {
      void actions.intake({ kind: 'photo', from: 'Unknown sender', sentAt, url: URL.createObjectURL(file), fileName: file.name }, file.name, file)
    } else {
      void file.text().then((body) => actions.intake({ kind: 'email', from: 'Unknown sender', subject: file.name, sentAt, body }, file.name))
    }
  }

  // The whole window is a drop target, so Anna can drop a file anywhere on the Inbox.
  useEffect(() => {
    const enter = (e: globalThis.DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      depth.current += 1
      setDragging(true)
    }
    const leave = () => {
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setDragging(false)
    }
    const over = (e: globalThis.DragEvent) => e.preventDefault()
    const drop = (e: globalThis.DragEvent) => {
      e.preventDefault()
      depth.current = 0
      setDragging(false)
      Array.from(e.dataTransfer?.files ?? []).forEach(takeFile)
    }
    window.addEventListener('dragenter', enter)
    window.addEventListener('dragleave', leave)
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    return () => {
      window.removeEventListener('dragenter', enter)
      window.removeEventListener('dragleave', leave)
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
    }
  }, [])

  const submitText = () => {
    if (!text.trim()) return
    void actions.intake({ kind: 'sms', from: 'Unknown sender', sentAt: new Date().toISOString(), body: text.trim() }, text.trim().slice(0, 60))
    setText('')
    setMode('idle')
  }

  return (
    <Sheet
      className={cx(
        'mt-6 p-5 transition-[background-color,box-shadow] duration-150',
        dragging && 'bg-hover! shadow-[0_0_0_2px_var(--color-ink),var(--shadow-sheet)]!',
      )}
      aria-label={t.newOrder}
      onDragOver={(e: DragEvent) => e.preventDefault()}
    >
      {mode === 'paste' ? (
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            submitText()
          }}
        >
          <label htmlFor="paste" className="font-medium">
            {t.pasteLabel}
          </label>
          <textarea
            id="paste"
            autoFocus
            rows={4}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submitText()
              if (e.key === 'Escape') setMode('idle')
            }}
            placeholder="Hej! 20 säckar cement till fredag…"
            className="w-full resize-y rounded-[var(--radius-inner)] bg-ground px-4 py-3 leading-relaxed outline-none placeholder:text-ink-3 focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none"
          />
          <div className="flex items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => setMode('idle')}>
              {t.cancel}
            </Button>
            <Button variant="primary" type="submit" disabled={!text.trim()}>
              {t.readMessage}
            </Button>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
          <div className="min-w-0 sm:flex-1">
            <p className="font-medium">{dragging ? t.dropToRead : t.dropAnywhere}</p>
            <p className="mt-0.5 text-sm text-ink-2">{t.dropHint}</p>
          </div>
          <div className="flex items-center gap-2">
            <Button onClick={() => setMode('paste')}>
              <ClipboardPaste className="size-4" strokeWidth={2} aria-hidden />
              {t.pasteText}
            </Button>
            <Button onClick={() => fileInput.current?.click()}>
              <Upload className="size-4" strokeWidth={2} aria-hidden />
              {t.chooseFile}
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept="image/*,.txt,.eml"
              className="hidden"
              onChange={(e) => {
                Array.from(e.target.files ?? []).forEach(takeFile)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      )}
    </Sheet>
  )
}
