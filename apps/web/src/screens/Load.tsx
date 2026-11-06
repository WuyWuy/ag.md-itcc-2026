import { useEffect, useRef, useState } from 'react'
import { mockCountryConfigs, type Country, type LoadingPhoto, type Order, type OrderLine } from '@agmd/shared'
import { ArrowLeft, Camera, ChevronRight, CircleX, TriangleAlert } from 'lucide-react'
import { ListRowsSkeleton, OrderFailed, OrderSkeleton, OrdersFailed, StaleNotice } from '../components/LoadStates'
import { Button, cx, Sheet, SuccessCheck, Swap } from '../components/ui'
import { actions, useStore } from '../data/store'
import { blurFaces, FACE_BLUR_READY } from '../lib/blurFaces'
import { deliveryDay, deliveryWindow } from '../lib/format'
import { useT, type Dict } from '../lib/i18n'
import {
  createPhotoFlow,
  faceNote,
  failureOf,
  readyToLoad,
  shrinkPhoto,
  type PhotoFailure,
  type PreparedPhoto,
} from '../lib/loadPhoto'
import { loadView } from '../lib/ordersLoad'
import { href, navigate } from '../lib/router'
import { isCounted, orderNo } from './Pick'

// CP3 on the loader's phone: one photo of the pallet per order (D-014, D-023).
// Rules and the path from camera to upload live in lib/loadPhoto.ts. The face blur lives in lib/blurFaces.ts.

const checkpointsOf = (c: Country) => mockCountryConfigs.find((x) => x.country === c)?.enabledCheckpoints ?? []

// ---------- Load list ----------

const POLL_MS = 5000

export function LoadList() {
  const { orders, country, loaded, loadFailure } = useStore()
  const t = useT()
  const checkpoints = checkpointsOf(country)

  // Johan closes an order while Lars's phone sits on this list, so no focus event ever fires here.
  useEffect(() => {
    void actions.reload()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void actions.reload()
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [])

  if (!checkpoints.includes('CP3')) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.loadList}</h1>
        <Sheet className="mt-6 p-6">
          <h2 className="text-lg font-semibold">{t.loadOffTitle(t.country[country])}</h2>
          <p className="mt-2 text-ink-2">{t.loadOffBody(t.country[country])}</p>
        </Sheet>
      </main>
    )
  }

  // Whatever has to leave soonest comes first.
  const queue = orders
    .filter((o) => o.country === country && readyToLoad(o.status, checkpoints))
    .sort((a, b) => (a.deliveryDate ?? '9999').localeCompare(b.deliveryDate ?? '9999') || a.createdAt.localeCompare(b.createdAt))
  const view = loadView(queue.length > 0, { loaded, loadFailure })

  return (
    <main className="mx-auto max-w-2xl touch-pan-y touch-pinch-zoom px-4 py-6 select-none [-webkit-touch-callout:none] sm:px-6 sm:py-10">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em]">{t.loadList}</h1>
      {queue.length > 0 && <p className="mt-1 text-ink-2">{t.toLoad(queue.length)}</p>}

      {view === 'stale' && <StaleNotice about="orders" phone className="mt-5" />}
      {view === 'failed' && loadFailure ? (
        <OrdersFailed failure={loadFailure} phone className="mt-5" />
      ) : (
        <Sheet className={cx('overflow-hidden', view === 'stale' ? 'mt-3' : 'mt-5')} aria-label={t.loadList} aria-busy={view === 'loading'}>
          {view === 'loading' && <ListRowsSkeleton />}
          {view === 'none' && <p className="px-5 py-12 text-center text-ink-2">{t.nothingToLoad}</p>}
          {queue.length > 0 && (
            <ul role="list">
              {queue.map((o) => (
                <LoadRow key={o.id} order={o} />
              ))}
            </ul>
          )}
        </Sheet>
      )}
    </main>
  )
}

function LoadRow({ order }: { order: Order }) {
  const t = useT()
  const [name] = (order.customerRef ?? t.unknownSender).split(', ')
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  return (
    <li className="border-b border-line last:border-b-0">
      <a
        href={href({ name: 'loading', orderId: order.id })}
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
          <span className="block font-medium tabular-nums">{t.lineCount(order.lines.length)}</span>
          <span className="block text-sm text-ink-3">{t.status[order.status]}</span>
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

export function Loading({ orderId }: { orderId: string }) {
  const { orders, loaded, loadFailure } = useStore()
  const t = useT()
  const order = orders.find((o) => o.id === orderId)
  const view = loadView(Boolean(order), { loaded, loadFailure })
  const page = { backHref: href({ name: 'load' }), backLabel: t.loadList }

  if (view === 'loading') return <OrderSkeleton {...page} />
  if (view === 'failed' && loadFailure) return <OrderFailed failure={loadFailure} {...page} />
  if (!order) return <NotLoadable order={null} />
  return <LoadingOrder key={order.id} order={order} />
}

function NotLoadable({ order }: { order: Order | null }) {
  const t = useT()
  let title = t.orderNotFound
  let body = t.maybeRemoved
  if (order) {
    if (!checkpointsOf(order.country).includes('CP3')) {
      title = t.loadOffTitle(t.country[order.country])
      body = t.loadOffBody(t.country[order.country])
    } else if (order.status === 'LOADED') {
      title = t.alreadyLoadedTitle
      body = t.alreadyLoadedBody
    } else {
      title = t.notLoadableTitle
      body = t.notLoadableBody(t.status[order.status])
    }
  }
  return (
    <main className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="mt-2 text-ink-2">
        {body}{' '}
        <a href={href({ name: 'load' })} className="underline underline-offset-4">
          {t.backToLoadList}
        </a>
      </p>
      <StaleNotice about="order" phone className="mt-4" />
    </main>
  )
}

type Step =
  | { name: 'empty' }
  | { name: 'preparing' }
  | { name: 'ready'; photo: PreparedPhoto }
  | { name: 'sending'; photo: PreparedPhoto }
  | { name: 'failed'; failure: PhotoFailure; photo: PreparedPhoto | null }
  | { name: 'saved'; photo: PreparedPhoto; saved: LoadingPhoto }

function useObjectUrl(blob: Blob | null) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const next = URL.createObjectURL(blob)
    setUrl(next)
    return () => URL.revokeObjectURL(next)
  }, [blob])
  return url
}

function LoadingOrder({ order }: { order: Order }) {
  const t = useT()
  const [step, setStep] = useState<Step>({ name: 'empty' })
  const [flow] = useState(() =>
    createPhotoFlow({
      blur: blurFaces,
      shrink: shrinkPhoto,
      upload: (photo) => actions.attachLoadingPhoto(order.id, photo),
    }),
  )
  const camera = useRef<HTMLInputElement>(null)
  const photo = 'photo' in step ? step.photo : null
  const preview = useObjectUrl(photo?.blob ?? null)

  const prepare = async (file: File) => {
    setStep({ name: 'preparing' })
    try {
      setStep({ name: 'ready', photo: await flow.take(file) })
    } catch (err) {
      console.error('Load photo not prepared:', err)
      setStep({ name: 'failed', failure: { kind: 'prepare' }, photo: null })
    }
  }

  const send = async (prepared: PreparedPhoto) => {
    setStep({ name: 'sending', photo: prepared })
    try {
      setStep({ name: 'saved', photo: prepared, saved: await flow.send() })
    } catch (err) {
      const failure = failureOf(err)
      setStep({ name: 'failed', failure, photo: prepared })
      if (failure.kind === 'conflict') void actions.reload()
    }
  }

  // The store turns LOADED while a send finishes, and after a conflict. Those two steps still have something to say.
  const holding =
    step.name === 'sending' || step.name === 'saved' || (step.name === 'failed' && step.failure.kind === 'conflict')
  if (!holding && !readyToLoad(order.status, checkpointsOf(order.country))) return <NotLoadable order={order} />

  const [name] = (order.customerRef ?? t.unknownSender).split(', ')
  const slot = deliveryWindow(order.deliveryTimeFrom, order.deliveryTimeTo, t)
  const no = orderNo(order.id)
  const note = photo && faceNote(photo, FACE_BLUR_READY)
  const openCamera = () => camera.current?.click()

  return (
    // A thumb resting on the screen must not select text or open the iPhone's copy menu, and the page only scrolls up and down.
    <main className="mx-auto max-w-xl touch-pan-y touch-pinch-zoom px-4 pt-3 pb-4 select-none [-webkit-touch-callout:none] sm:px-6">
      <a
        href={href({ name: 'load' })}
        className="-mt-1 -ml-2 inline-flex h-12 touch-manipulation items-center gap-1.5 rounded-full px-2 text-sm font-medium text-ink-2 transition-colors duration-150 hover:text-ink"
      >
        <ArrowLeft className="size-4" strokeWidth={2} aria-hidden />
        {t.loadList}
      </a>
      <div className="-mt-1 flex flex-wrap items-baseline gap-x-2.5">
        <h1 className="text-[22px] leading-tight font-semibold tracking-[-0.02em]">{name}</h1>
        <p className="text-sm text-ink-2">
          {t.orderNo(no)}
          {order.deliveryDate && ` · ${deliveryDay(order.deliveryDate, t.locale)}`}
          {slot && ` · ${slot}`}
        </p>
      </div>

      <StaleNotice about="order" phone className="mt-3" />

      <Sheet className="mt-3 overflow-hidden">
        {!FACE_BLUR_READY && <FaceBlurWarning />}
        <PhotoFrame
          src={step.name === 'saved' ? step.saved.url : preview}
          alt={t.palletPhoto(no)}
          preparing={step.name === 'preparing' || (photo !== null && !preview)}
        />
        {note && photo && (
          <p className="px-5 pt-1 pb-3 text-sm text-ink-2">
            {note === 'blurred' ? t.facesBlurred(photo.facesDetected) : t.noFacesFound}
            {step.name === 'ready' && ` ${t.checkBeforeSending}`}
          </p>
        )}
        {step.name === 'failed' && <FailureNote failure={step.failure} />}
        {step.name === 'saved' && (
          <div role="status" className="px-5 pt-1 pb-4 [--check-blur-from:4px] [--check-y-amount:8px]">
            <p className="flex items-start gap-2 font-medium text-ok">
              <SuccessCheck />
              {t.orderLoaded(no)}
            </p>
            <p className="mt-0.5 text-sm text-ink-2">{t.photoOnTimeline}</p>
          </div>
        )}
      </Sheet>

      {step.name !== 'saved' && (
        <Sheet className="mt-3" aria-label={t.lines}>
          <ul role="list" className="p-2">
            {order.lines.map((l) => (
              <LoadLine key={l.id} line={l} order={order} />
            ))}
          </ul>
        </Sheet>
      )}

      <div className="sticky bottom-3 z-20 mt-3 flex gap-2 rounded-[var(--radius-sheet)] bg-sheet p-3 shadow-[var(--shadow-float)]">
        <StepActions step={step} onCamera={openCamera} onSend={(p) => void send(p)} />
      </div>

      {/* capture opens the camera on a phone. A desktop browser ignores it and opens a file picker. */}
      <input
        ref={camera}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so the same file can be chosen again
          if (file) void prepare(file)
        }}
      />
    </main>
  )
}

// ---------- The photo ----------

/** A pallet between viewfinder corners: what the photo should show. Fixed size, so the stroke matches the icons. */
function PalletGuide() {
  return (
    <svg
      viewBox="0 0 160 124"
      width="160"
      height="124"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M2 18V2h16M142 2h16v16M158 106v16h-16M18 122H2v-16" strokeWidth="2" />
      <rect x="42" y="20" width="38" height="16" rx="4" />
      <rect x="80" y="20" width="38" height="16" rx="4" />
      <rect x="42" y="36" width="19" height="16" rx="4" />
      <rect x="61" y="36" width="38" height="16" rx="4" />
      <rect x="99" y="36" width="19" height="16" rx="4" />
      <rect x="42" y="52" width="38" height="16" rx="4" />
      <rect x="80" y="52" width="38" height="16" rx="4" />
      <rect x="42" y="68" width="19" height="16" rx="4" />
      <rect x="61" y="68" width="38" height="16" rx="4" />
      <rect x="99" y="68" width="19" height="16" rx="4" />
      <path d="M32 84h96v5H32zM32 100h96M38 89h12v11H38zM74 89h12v11H74zM110 89h12v11h-12z" />
    </svg>
  )
}

/** transitions-dev "Skeleton loader and reveal": the guide or the waiting text cross-fades into the photo in one fixed slot. */
function PhotoFrame({ src, alt, preparing }: { src: string | null; alt: string; preparing: boolean }) {
  const t = useT()
  const [shown, setShown] = useState(false)
  if (!src && shown) setShown(false)
  const waiting = preparing || src !== null
  return (
    <div
      className={cx(
        't-skel m-[8px] h-[44dvh] min-h-56 overflow-hidden rounded-[var(--radius-inner)] bg-ground',
        shown && 'is-revealed',
      )}
    >
      <div className="t-skel-skeleton grid place-items-center px-6 text-center" aria-hidden={shown}>
        {waiting ? (
          <p role="status" className={cx('font-medium text-ink-3', !shown && 't-shimmer')} data-text={t.preparingPhoto}>
            {t.preparingPhoto}
          </p>
        ) : (
          <div className="flex flex-col items-center gap-3">
            <span className="text-ink-3">
              <PalletGuide />
            </span>
            <p className="text-ink-2">{t.palletHint}</p>
          </div>
        )}
      </div>
      <div className="t-skel-content">
        {/* The same element keeps its picture when src moves from the local preview to the stored file. */}
        {src && (
          <img
            src={src}
            alt={alt}
            onLoad={() => setShown(true)}
            className="size-full rounded-[var(--radius-inner)] object-contain outline outline-1 -outline-offset-1 outline-[oklch(0_0_0/0.1)]"
          />
        )}
      </div>
    </div>
  )
}

/** Shown as long as lib/blurFaces.ts is the stand-in. No other text on this screen may suggest a blur happened. */
function FaceBlurWarning() {
  const t = useT()
  return (
    <div className="flex items-start gap-2 bg-bad-tint px-5 py-3">
      <TriangleAlert className="mt-0.5 size-[18px] shrink-0 text-bad" strokeWidth={2} aria-hidden />
      <div>
        <p className="font-medium text-bad">{t.faceBlurOff}</p>
        <p className="text-sm">{t.faceBlurOffHint}</p>
      </div>
    </div>
  )
}

function FailureNote({ failure }: { failure: PhotoFailure }) {
  const t = useT()
  const { title, body } = failureText(failure, t)
  return (
    <div role="alert" className="bg-bad-tint px-5 py-3">
      <p className="flex items-center gap-2 font-medium text-bad">
        <CircleX className="size-[18px] shrink-0" strokeWidth={2} aria-hidden />
        {title}
      </p>
      <p className="mt-0.5 text-sm">{body}</p>
    </div>
  )
}

function failureText(failure: PhotoFailure, t: Dict) {
  if (failure.kind !== 'conflict') return t.photoFailure[failure.kind]
  if (failure.status === 'LOADED') return { title: t.conflictTitle, body: t.conflictLoaded }
  if (failure.status) return { title: t.conflictTitle, body: t.conflictStatus(t.status[failure.status]) }
  return { title: t.conflictTitle, body: t.conflictOff }
}

// ---------- Actions ----------

const ACTION = 'h-12! flex-1 touch-manipulation px-5'

/** Always in the same place at the bottom of the screen, whichever step the order is at. */
function StepActions({
  step,
  onCamera,
  onSend,
}: {
  step: Step
  onCamera: () => void
  onSend: (photo: PreparedPhoto) => void
}) {
  const t = useT()
  const backToList = (
    <Button variant="primary" onClick={() => navigate({ name: 'load' })} className={ACTION}>
      {t.backToLoadList}
    </Button>
  )
  const take = (
    <Button variant="primary" disabled={step.name === 'preparing'} onClick={onCamera} className={ACTION}>
      <Camera className="size-[18px]" strokeWidth={2} aria-hidden />
      {t.takePhoto}
    </Button>
  )
  const retakeOrSend = (photo: PreparedPhoto, sendLabel: string) => (
    <>
      <Button disabled={step.name === 'sending'} onClick={onCamera} className={ACTION}>
        {t.retake}
      </Button>
      <Button variant="primary" disabled={step.name === 'sending'} onClick={() => onSend(photo)} className={ACTION}>
        <Swap swapKey={step.name === 'sending' ? 'sending' : 'send'}>{sendLabel}</Swap>
      </Button>
    </>
  )

  switch (step.name) {
    case 'empty':
    case 'preparing':
      return take
    case 'ready':
      return retakeOrSend(step.photo, t.sendPhoto)
    case 'sending':
      return retakeOrSend(step.photo, t.sendingPhoto)
    case 'saved':
      return backToList
    case 'failed': {
      if (step.failure.kind === 'conflict') return backToList
      const canResend = step.failure.kind === 'network' || step.failure.kind === 'server'
      return canResend && step.photo ? retakeOrSend(step.photo, t.sendAgain) : take
    }
  }
}

// ---------- Lines ----------

/** What should be on the pallet. A line closed short shows what was really picked. */
function LoadLine({ line, order }: { line: OrderLine; order: Order }) {
  const t = useT()
  const short = order.status === 'PICKED' && isCounted(line) && line.pickedQty < line.qty!
  return (
    <li className="flex min-h-14 items-center gap-3 rounded-[var(--radius-inner)] px-3 py-2">
      <span className="min-w-0 flex-1">
        <span className="block leading-snug font-medium">{line.product?.nameSv ?? line.rawText}</span>
        {line.product && <span className="block font-mono text-[13px] text-ink-3">{line.product.sku}</span>}
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-xl leading-tight font-semibold tabular-nums">
          {short ? `${line.pickedQty}/${line.qty}` : line.qty}
        </span>
        <span className="block text-sm text-ink-3">{short ? t.closedShortLine : line.unit}</span>
      </span>
    </li>
  )
}
