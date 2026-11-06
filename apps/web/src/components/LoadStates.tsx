import { useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { Button, cx, Sheet, Swap } from './ui'
import { actions, useStore } from '../data/store'
import { useT, type Dict } from '../lib/i18n'
import { atLeast, type LoadFailure } from '../lib/ordersLoad'

// What the screens built on the order store show while it loads and when it fails. The look is the Overview's and the
// Timeline's: .t-skel-bar placeholders, a title in Reject Red in a sheet, a full page for one order, and Try again.

const failureText = (failure: LoadFailure, t: Dict) => (failure === 'unreadable' ? t.unexpectedData : t.loadFailure[failure])

// With the API off the failure comes back within milliseconds, and the press would seem to do nothing. The text swap
// takes about 300 ms of this, which leaves "Trying…" on screen long enough to read.
const MIN_BUSY_MS = 700

/** `phone`: 45px tall, like every other action on the warehouse screens. */
function RetryButton({ phone, className }: { phone?: boolean; className?: string }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const retry = () => {
    setBusy(true)
    void atLeast(actions.reload(), MIN_BUSY_MS).finally(() => setBusy(false))
  }
  return (
    <Button
      disabled={busy}
      onClick={retry}
      // The width holds both labels, in both languages, so the button does not jump when it is pressed.
      className={cx('min-w-[8rem] disabled:text-ink-3', phone && 'h-12! touch-manipulation px-6', className)}
    >
      <Swap swapKey={busy ? 'busy' : 'idle'}>{busy ? t.tryingAgain : t.tryAgain}</Swap>
    </Button>
  )
}

// ---------- A list ----------

/** The list could not load and has nothing to keep on screen. */
export function OrdersFailed({ failure, phone, className }: { failure: LoadFailure; phone?: boolean; className?: string }) {
  const t = useT()
  return (
    <Sheet className={cx('flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between', className)}>
      <div className="min-w-0" role="alert">
        <h2 className="font-medium text-bad">{t.ordersFailed}</h2>
        <p className="mt-0.5 text-sm text-ink-2">{failureText(failure, t)}</p>
      </div>
      <RetryButton phone={phone} className="shrink-0" />
    </Sheet>
  )
}

/** A reload failed and older data stays on screen. Polite, because a list that polls can stay in this state for long. */
export function StaleNotice({ about, phone, className }: { about: 'orders' | 'order'; phone?: boolean; className?: string }) {
  const { loadFailure } = useStore()
  const t = useT()
  if (!loadFailure) return null
  return (
    <Sheet className={cx('flex items-center justify-between gap-4 py-3 pr-3 pl-5', className)}>
      <div className="min-w-0" role="status">
        <h2 className="font-medium text-bad">{t.refreshFailed}</h2>
        <p className="mt-0.5 text-sm text-ink-2">{about === 'order' ? t.staleOrder : t.staleOrders}</p>
      </div>
      <RetryButton phone={phone} className="shrink-0" />
    </Sheet>
  )
}

const ROWS = [0, 1, 2, 3]

function LoadingStatus() {
  const t = useT()
  return (
    <p className="sr-only" role="status">
      {t.loading}
    </p>
  )
}

/** Rows for the Inbox and Overview tables: `grid` is the table's own, so the bars sit under its column headers. */
export function TableRowsSkeleton({ grid }: { grid: string }) {
  return (
    <>
      <LoadingStatus />
      <ul role="list" aria-hidden>
        {ROWS.map((i) => (
          <li key={i} className="border-b border-line last:border-b-0">
            <div className={cx(grid, 'min-h-[64px] px-5 py-3')}>
              <span className="min-w-0">
                <span className="t-skel-bar h-4 w-40 max-w-full" />
                <span className="t-skel-bar mt-1.5 h-3.5 w-24 max-w-full" />
              </span>
              {/* In a wrapper: .t-skel-bar sets display, which would beat `hidden` on the bar itself. */}
              <span className="hidden md:block">
                <span className="t-skel-bar h-4 w-16" />
              </span>
              <span className="hidden md:block">
                <span className="t-skel-bar ml-auto h-4 w-5" />
              </span>
              <span className="t-skel-bar h-4 w-20" />
              <span className="hidden md:block">
                <span className="t-skel-bar h-4 w-20" />
              </span>
              <span className="hidden md:block">
                <span className="t-skel-bar h-4 w-16" />
              </span>
              <span />
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Rows for the Pick list and the Load list. */
export function ListRowsSkeleton() {
  return (
    <>
      <LoadingStatus />
      <ul role="list" aria-hidden>
        {ROWS.map((i) => (
          <li key={i} className="flex min-h-[72px] items-center gap-3 border-b border-line px-5 py-3 last:border-b-0">
            <span className="min-w-0 flex-1">
              <span className="t-skel-bar h-4 w-36 max-w-full" />
              <span className="t-skel-bar mt-1.5 h-3.5 w-48 max-w-full" />
            </span>
            <span className="shrink-0">
              <span className="t-skel-bar ml-auto h-4 w-12" />
              <span className="t-skel-bar mt-1.5 h-3.5 w-16" />
            </span>
            <span className="size-5 shrink-0" />
          </li>
        ))}
      </ul>
    </>
  )
}

// ---------- One order ----------

/** Where the order's own screen goes back to. `wide`: the laptop's Review layout. Otherwise the phone's column. */
type OrderPage = { wide?: boolean; backHref: string; backLabel: string }

const pageClass = (wide?: boolean) => (wide ? 'mx-auto max-w-[1440px] px-4 pt-6 pb-10 sm:px-6' : 'mx-auto max-w-xl px-4 pt-3 pb-4 sm:px-6')

function BackLink({ wide, backHref, backLabel }: OrderPage) {
  return (
    <a
      href={backHref}
      className={cx(
        '-ml-2 inline-flex items-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink-2 transition-colors duration-150 hover:text-ink',
        wide ? 'h-9' : '-mt-1 h-12 touch-manipulation',
      )}
    >
      <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
      {backLabel}
    </a>
  )
}

/** The order is not in the store and the load failed, so nothing can be said about the order itself. */
export function OrderFailed({ failure, ...page }: OrderPage & { failure: LoadFailure }) {
  const t = useT()
  return (
    <main className={pageClass(page.wide)}>
      <BackLink {...page} />
      <div role="alert">
        <h1 className={cx('font-semibold tracking-[-0.02em]', page.wide ? 'mt-2 text-[28px] leading-tight' : 'text-[22px] leading-tight')}>
          {t.orderFailed}
        </h1>
        <p className="mt-2 max-w-prose text-ink-2">{failureText(failure, t)}</p>
      </div>
      <RetryButton phone={!page.wide} className="mt-4" />
    </main>
  )
}

export function OrderSkeleton(page: OrderPage) {
  return (
    <main className={pageClass(page.wide)}>
      <BackLink {...page} />
      <LoadingStatus />
      {page.wide ? (
        <div aria-hidden>
          <span className="t-skel-bar mt-2 h-[35px] w-64 max-w-full" />
          <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
            <Sheet className="p-5 lg:col-span-5">
              <span className="t-skel-bar h-5 w-40" />
              <span className="t-skel-bar mt-4 h-28 w-full" />
            </Sheet>
            <Sheet className="p-5 lg:col-span-7">
              <span className="t-skel-bar h-6 w-44" />
              {ROWS.map((i) => (
                <span key={i} className="t-skel-bar mt-4 h-10 w-full" />
              ))}
            </Sheet>
          </div>
        </div>
      ) : (
        <div aria-hidden>
          <span className="t-skel-bar h-7 w-48 max-w-full" />
          <Sheet className="mt-3 p-5">
            <span className="t-skel-bar h-4 w-32" />
            <span className="t-skel-bar mt-3 h-[4.5rem] w-28" />
            <span className="t-skel-bar mt-5 h-[26dvh] min-h-44 w-full" />
          </Sheet>
          <Sheet className="mt-3 p-5">
            {ROWS.slice(0, 3).map((i) => (
              <span key={i} className="t-skel-bar mt-4 h-10 w-full first:mt-0" />
            ))}
          </Sheet>
        </div>
      )}
    </main>
  )
}
