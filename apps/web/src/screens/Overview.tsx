import { Checkpoint, type Country, type CountryConfig, type Kpi, type OrderStatus } from '@agmd/shared'
import { ChevronRight, Info } from 'lucide-react'
import { ChannelLabel, channelOf } from '../components/Channel'
import { OrdersFailed, StaleNotice, TableRowsSkeleton } from '../components/LoadStates'
import { Button, cx, DataTag, PopNumber, Sheet } from '../components/ui'
import type { DemoOrder } from '../data/demo'
import { useStore } from '../data/store'
import { api, ApiRequestError } from '../lib/api'
import { deliveryDay, deliveryWindow, received } from '../lib/format'
import { useT } from '../lib/i18n'
import { loadKpi, type KpiResult } from '../lib/kpi'
import { loadView } from '../lib/ordersLoad'
import { href } from '../lib/router'
import { shownCheckpoints } from '../lib/timeline'
import { useResource } from '../lib/useResource'

// The supervisor's home: what the checkpoints stopped in the chosen country, then every order of that country.
// Read only. Each order opens its timeline.

// `country` travels with the numbers: while another country loads, the old numbers must keep their own country's name.
type Loaded = KpiResult & { country: Country; enabled: Checkpoint[] }

async function loadOverview(country: Country): Promise<Loaded> {
  const [result, configs] = await Promise.all([loadKpi(country), api<CountryConfig[]>('GET', '/api/country-config')])
  return { ...result, country, enabled: configs.find((c) => c.country === country)?.enabledCheckpoints ?? [] }
}

export function Overview() {
  const { orders, country, loaded, loadFailure } = useStore()
  const t = useT()
  const res = useResource(() => loadOverview(country), country)
  const data = res.data
  const total = data ? Checkpoint.options.reduce((n, cp) => n + data.kpi.errorsBlockedByCheckpoint[cp], 0) : null
  const mine = orders.filter((o) => o.country === country)
  const ordersView = loadView(mine.length > 0, { loaded, loadFailure })

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.overview}</h1>
      <p className={cx('mt-1 min-h-[1.5em] text-ink-2 transition-opacity duration-150', res.loading && data && 'opacity-60')}>
        {data && total !== null ? (
          <>
            <span className="font-medium text-ink">
              <PopNumber id="overview-total" value={total} /> {t.errorsBlocked(total)}
            </span>
            {t.inCountry(t.country[data.country])}
            {data.source === 'sample' && (
              <>
                {' '}
                <DataTag>{t.sampleTag}</DataTag>
              </>
            )}
          </>
        ) : (
          t.country[country]
        )}
      </p>

      {res.error ? (
        <KpiError error={res.error} retry={res.retry} />
      ) : (
        // While another country loads, the old numbers stay in place and dim, so the page does not jump.
        <div className={cx('transition-opacity duration-150', res.loading && data && 'opacity-60')} aria-busy={res.loading}>
          {data ? <Numbers data={data} /> : <NumbersSkeleton />}
        </div>
      )}

      {ordersView === 'stale' && <StaleNotice about="orders" className="mt-4" />}
      {ordersView === 'failed' && loadFailure ? (
        <OrdersFailed failure={loadFailure} className="mt-4" />
      ) : (
        <Sheet className="mt-4 overflow-hidden" aria-label={t.orders} aria-busy={ordersView === 'loading'}>
          <div className={cx(GRID, 'hidden border-b border-line px-5 py-3 text-[13px] font-medium text-ink-3 md:grid')}>
            <span>{t.col.customer}</span>
            <span>{t.col.channel}</span>
            <span className="text-right">{t.col.lines}</span>
            <span>{t.colStatus}</span>
            <span>{t.col.delivery}</span>
            <span>{t.col.received}</span>
            <span />
          </div>
          {ordersView === 'loading' && <TableRowsSkeleton grid={GRID} />}
          {ordersView === 'none' && <p className="px-5 py-12 text-center text-ink-2">{t.empty.all}</p>}
          {mine.length > 0 && (
            <ul role="list">
              {mine.map((o) => (
                <OrderRow key={o.id} order={o} />
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </main>
  )
}

function KpiError({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT()
  return (
    <Sheet className="mt-6 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0" role="alert">
        <h2 className="font-medium text-bad">{t.kpiFailed}</h2>
        <p className="mt-0.5 text-sm text-ink-2">{error instanceof ApiRequestError ? error.message : t.unexpectedData}</p>
      </div>
      <Button onClick={retry}>{t.tryAgain}</Button>
    </Sheet>
  )
}

function Numbers({ data }: { data: Loaded }) {
  const t = useT()
  const { kpi, enabled, source, country } = data
  const blocked = kpi.errorsBlockedByCheckpoint
  const shown = shownCheckpoints(enabled, (cp) => blocked[cp] > 0)

  return (
    <>
      <Sheet className="mt-6 overflow-hidden" aria-label={t.errorsByCheckpoint}>
        {source === 'sample' && (
          <p className="flex items-center gap-2 border-b border-line bg-ink/[0.06] px-5 py-3 font-medium">
            <Info className="size-4 shrink-0" strokeWidth={2} aria-hidden />
            {t.sampleKpi}
          </p>
        )}
        <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {shown.map((cp) => (
            <dl key={cp} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 p-5 sm:block">
              <dt>
                <span className="text-ink-3">{cp}</span> <span className="font-medium">{t.checkpoint[cp]}</span>
                <span className="mt-0.5 block text-sm text-ink-2 sm:hidden">{t.errorsBlocked(blocked[cp])}</span>
              </dt>
              <dd className="text-5xl leading-none font-semibold tracking-[-0.03em] sm:mt-4 sm:text-[4.5rem]">
                <PopNumber id={`kpi-${cp}`} value={blocked[cp]} />
              </dd>
              <dd className="mt-2 hidden text-sm text-ink-2 sm:block">{t.errorsBlocked(blocked[cp])}</dd>
            </dl>
          ))}
          {shown.length < Checkpoint.options.length && (
            // The empty space says why it is empty, so a country with fewer checkpoints does not read as missing data.
            <p className={cx('p-5 text-sm text-ink-2 sm:self-end', shown.length === 1 ? 'sm:col-span-2' : 'sm:col-span-1')}>
              {t.runsOnly(t.country[country], enabled.join(t.and))}
            </p>
          )}
        </div>
      </Sheet>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Sheet className="flex flex-col p-5 lg:col-span-4" aria-label={t.overrides}>
          <SectionTitle sample={source === 'sample'}>{t.overrides}</SectionTitle>
          <p className="mt-3 text-5xl leading-none font-semibold tracking-[-0.02em] lg:mt-auto">
            <PopNumber id="kpi-overrides" value={kpi.overrides} />
          </p>
          <p className="mt-3 text-sm text-ink-2">{t.overridesHint}</p>
        </Sheet>
        <Sheet className="p-5 lg:col-span-8" aria-label={t.ordersByStatus}>
          <SectionTitle sample={source === 'sample'}>{t.ordersByStatus}</SectionTitle>
          <StatusBars counts={kpi.ordersByStatus} />
        </Sheet>
      </div>
    </>
  )
}

/** The orders list below stays real while the numbers are a sample, so each block of numbers says so itself. */
function SectionTitle({ sample, children }: { sample: boolean; children: string }) {
  const t = useT()
  return (
    <h2 className="flex items-center gap-2 font-medium">
      {children}
      {sample && <DataTag>{t.sampleTag}</DataTag>}
    </h2>
  )
}

// The order an order moves through, with Rejected last because it leaves that flow. The flow carries meaning, so the
// bars keep it instead of being ranked by size.
const FLOW: OrderStatus[] = ['DRAFT', 'APPROVED', 'PICKING', 'PICKED', 'LOADED', 'REJECTED']

function StatusBars({ counts }: { counts: Kpi['ordersByStatus'] }) {
  const t = useT()
  const largest = Math.max(1, ...FLOW.map((s) => counts[s]))
  const total = FLOW.reduce((n, s) => n + counts[s], 0)
  return (
    <ul role="list" className="mt-3">
      {FLOW.map((s) => (
        <li
          key={s}
          title={t.shareOfOrders(total > 0 ? Math.round((counts[s] / total) * 100) : 0)}
          className="grid min-h-8 grid-cols-[5.5rem_minmax(0,1fr)_2.5rem] items-center gap-x-3 rounded-[4px] transition-colors duration-150 hover:bg-hover sm:grid-cols-[7rem_minmax(0,1fr)_3rem]"
        >
          <span className={cx('truncate text-sm', s === 'REJECTED' ? 'text-bad' : 'text-ink-2')}>{t.status[s]}</span>
          <span className="block h-full py-3 shadow-[inset_1px_0_0_var(--color-edge)]" aria-hidden>
            <span
              className="block h-full rounded-r-[4px] bg-ink-2 transition-[width] duration-[var(--duration-fast)] ease-[var(--ease-smooth-out)] motion-reduce:transition-none"
              style={{ width: counts[s] > 0 ? `max(2px, ${(counts[s] / largest) * 100}%)` : 0 }}
            />
          </span>
          <span className={cx('text-right tabular-nums', counts[s] === 0 && 'text-ink-3')}>{counts[s]}</span>
        </li>
      ))}
    </ul>
  )
}

function NumbersSkeleton() {
  const t = useT()
  return (
    <>
      <p className="sr-only" role="status">
        {t.loading}
      </p>
      <Sheet className="mt-6 overflow-hidden" aria-hidden>
        <div className="grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {[0, 1, 2].map((i) => (
            <div key={i} className="p-5">
              <span className="t-skel-bar h-5 w-32" />
              <span className="t-skel-bar mt-4 h-12 w-20 sm:h-[4.5rem] sm:w-28" />
              <span className="t-skel-bar mt-2 h-4 w-24" />
            </div>
          ))}
        </div>
      </Sheet>
      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12" aria-hidden>
        <Sheet className="p-5 lg:col-span-4">
          <span className="t-skel-bar h-5 w-24" />
          <span className="t-skel-bar mt-3 h-10 w-16" />
          <span className="t-skel-bar mt-3 h-4 w-48 max-w-full" />
        </Sheet>
        <Sheet className="p-5 lg:col-span-8">
          <span className="t-skel-bar h-5 w-32" />
          <span className="t-skel-bar mt-3 h-[12rem] w-full" />
        </Sheet>
      </div>
    </>
  )
}

const GRID =
  'grid grid-cols-[minmax(0,1fr)_auto_20px] md:grid-cols-[minmax(0,2.2fr)_110px_48px_minmax(0,1.3fr)_120px_110px_20px] items-center gap-x-4 md:gap-x-6'

function OrderRow({ order }: { order: DemoOrder }) {
  const t = useT()
  const [name, ...org] = (order.customerRef ?? t.unknownSender).split(', ')
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  return (
    <li className="border-b border-line last:border-b-0">
      <a
        href={href({ name: 'timeline', orderId: order.id })}
        className={cx(
          GRID,
          'group min-h-[64px] px-5 py-3 transition-colors duration-150 hover:bg-hover focus-visible:bg-hover focus-visible:outline-offset-[-2px]',
        )}
      >
        <span className="min-w-0">
          <span className="block truncate font-medium">{name}</span>
          <span className="block truncate text-sm text-ink-3">{org.join(', ') || t.channel[channelOf(order.source).key]}</span>
        </span>
        <span className="hidden md:block">
          <ChannelLabel source={order.source} />
        </span>
        <span className="hidden text-right tabular-nums text-ink-2 md:block">{order.lines.length}</span>
        {/* A status is a word. Nothing here is amber: the supervisor reads these orders and has no decision to make on them. */}
        <span className={cx('text-sm md:text-[15px]', order.status === 'REJECTED' ? 'text-bad' : 'text-ink-2')}>{t.status[order.status]}</span>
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
