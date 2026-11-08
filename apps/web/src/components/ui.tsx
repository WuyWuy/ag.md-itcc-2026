import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { flushSync } from 'react-dom'
import { CircleX, TriangleAlert } from 'lucide-react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

// Elevation comes from layered shadows; the primary button adds a 1px top highlight so it reads as raised.
const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-primary text-on-primary shadow-[inset_0_1px_0_oklch(1_0_0/0.14),0_1px_2px_oklch(0.2_0.01_260/0.2),0_4px_12px_-4px_oklch(0.2_0.01_260/0.35)] hover:bg-primary-hover hover:shadow-[inset_0_1px_0_oklch(1_0_0/0.16),0_2px_4px_oklch(0.2_0.01_260/0.2),0_8px_20px_-6px_oklch(0.2_0.01_260/0.4)] disabled:bg-ink/[0.08] disabled:text-ink-3 disabled:shadow-none',
  secondary:
    'bg-sheet text-ink shadow-[0_0_0_1px_var(--color-edge),0_1px_2px_oklch(0.2_0.01_260/0.06)] hover:bg-hover hover:shadow-[0_0_0_1px_var(--color-edge-strong),0_2px_6px_-2px_oklch(0.2_0.01_260/0.12)]',
  ghost: 'text-ink-2 hover:bg-ink/[0.06] hover:text-ink',
  danger: 'bg-bad text-on-bad hover:bg-bad/88 disabled:bg-bad/30',
}

export function Button({
  variant = 'secondary',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[15px] font-medium whitespace-nowrap select-none',
        'cursor-pointer transition-[background-color,color,box-shadow,scale] duration-200 ease-out active:scale-[0.96]',
        'disabled:cursor-not-allowed disabled:active:scale-100',
        VARIANTS[variant],
        className,
      )}
      {...props}
    />
  )
}

export function Sheet({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cx('rounded-[var(--radius-sheet)] bg-sheet shadow-[var(--shadow-sheet)]', className)} {...props} />
}

/** A neutral wash, like the Demo data tag: a fact about the data, not a status (SIMULATED, Sample). */
export function DataTag({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-ink/[0.06] px-2 py-0.5 text-xs font-medium text-ink-2">{children}</span>
}

type TabOption<T extends string> = { value: T; label: ReactNode; title?: string }

/** transitions-dev "Tabs sliding": the active pill slides between options. */
export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: TabOption<T>[]
  value: T
  onChange: (v: T) => void
  label: string
}) {
  const bar = useRef<HTMLDivElement>(null)
  const pill = useRef<HTMLSpanElement>(null)
  const animated = useRef(false)

  useLayoutEffect(() => {
    const move = (animate: boolean) => {
      const tab = bar.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')
      const p = pill.current
      if (!tab || !p) return
      // A control measured while hidden (inside a closed dialog) has no width yet: snap, don't slide in from 0.
      if (!animate || tab.offsetWidth === 0 || !p.style.width || p.style.width === '0px') {
        const prev = p.style.transition
        p.style.transition = 'none'
        p.style.transform = `translateX(${tab.offsetLeft}px)`
        p.style.width = `${tab.offsetWidth}px`
        void p.offsetWidth
        p.style.transition = prev
      } else {
        p.style.transform = `translateX(${tab.offsetLeft}px)`
        p.style.width = `${tab.offsetWidth}px`
      }
    }
    move(animated.current)
    animated.current = true
    const onResize = () => move(false)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  })

  return (
    <div ref={bar} className="t-tabs" role="tablist" aria-label={label}>
      <span ref={pill} className="t-tabs-pill" aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          className="t-tab inline-flex items-center gap-1.5 text-sm font-medium select-none"
          role="tab"
          aria-selected={o.value === value}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

// ---------- transitions-dev "Number pop-in" ----------

// Last value shown per counter, so a count that changed while its screen was closed still pops on return.
const lastSeen = new Map<string, number>()

export function PopNumber({ value, id }: { value: number; id: string }) {
  const state = useRef<{ value: number; animate: boolean } | null>(null)
  if (!state.current || state.current.value !== value) {
    const before = state.current?.value ?? lastSeen.get(id)
    state.current = { value, animate: before !== undefined && before !== value }
  }
  useEffect(() => {
    lastSeen.set(id, value)
  }, [id, value])

  const chars = String(value).split('')
  return (
    <span key={value} className={cx('t-digit-group tabular-nums', state.current.animate && 'is-animating')}>
      {chars.map((c, i) => (
        <span
          key={i}
          className="t-digit"
          data-stagger={chars.length > 1 ? (i === chars.length - 2 ? '1' : i === chars.length - 1 ? '2' : undefined) : undefined}
        >
          {c}
        </span>
      ))}
    </span>
  )
}

// ---------- transitions-dev "Text states swap" ----------

/** Swaps between two states of a label: the old one exits up with a blur, the new one rises in. */
export function Swap({ swapKey, children }: { swapKey: string; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shownKey, setShownKey] = useState(swapKey)
  const lastLive = useRef(children)
  const live = shownKey === swapKey
  if (live) lastLive.current = children

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (live) {
      // The key came back before the exit finished, so the old text stays and has to fade back in.
      el.classList.remove('is-exit')
      return
    }
    el.classList.add('is-exit')
    const t = window.setTimeout(() => {
      flushSync(() => setShownKey(swapKey))
      el.classList.remove('is-exit')
      el.classList.add('is-enter-start')
      void el.offsetHeight
      el.classList.remove('is-enter-start')
    }, 150)
    return () => window.clearTimeout(t)
  }, [live, swapKey])

  return (
    <span ref={ref} className="t-text-swap">
      {live ? children : lastLive.current}
    </span>
  )
}

// ---------- transitions-dev "Success check" ----------

export function SuccessCheck() {
  const svg = useRef<SVGSVGElement>(null)
  // Measure each path so the stroke draws exactly its own length.
  useLayoutEffect(() => {
    svg.current?.querySelectorAll('path').forEach((p) => {
      const len = String(Math.ceil(p.getTotalLength()) + 1)
      p.style.strokeDasharray = len
      p.style.strokeDashoffset = len
    })
  }, [])
  return (
    <span className="t-success-check mt-0.5 shrink-0" data-state="in" aria-hidden>
      <svg
        ref={svg}
        viewBox="0 0 20 20"
        width="20"
        height="20"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 1.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0-17Z" />
        <path d="M6.5 10.4l2.4 2.4 4.6-4.9" />
      </svg>
    </span>
  )
}

// ---------- Toast (transitions-dev "Toast open / close") ----------

/** done: it worked. rejected: it did not happen. warning: it happened, but something after it did not (D-028). */
type ToastTone = 'done' | 'rejected' | 'warning'
type ToastState = { open: boolean; title: string; detail?: string; tone: ToastTone; key: number }
let toastState: ToastState = { open: false, title: '', tone: 'done', key: 0 }
const toastListeners = new Set<() => void>()
let toastTimer = 0

export function showToast(title: string, detail?: string, tone: ToastTone = 'done') {
  window.clearTimeout(toastTimer)
  toastState = { open: true, title, detail, tone, key: toastState.key + 1 }
  toastListeners.forEach((l) => l())
  toastTimer = window.setTimeout(() => {
    toastState = { ...toastState, open: false }
    toastListeners.forEach((l) => l())
  }, 4200)
}

export function Toast() {
  const t = useSyncExternalStore(
    (l) => {
      toastListeners.add(l)
      return () => toastListeners.delete(l)
    },
    () => toastState,
  )
  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 vt-toast"
      aria-live="polite"
    >
      <div
        className={cx(
          't-toast flex max-w-[min(560px,100%)] items-start gap-3 rounded-[var(--radius-sheet)] bg-ink px-4 py-3 text-sheet shadow-[var(--shadow-float)]',
          t.open && 'is-open',
        )}
      >
        {t.tone === 'rejected' ? (
          <CircleX className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden />
        ) : t.tone === 'warning' ? (
          <TriangleAlert className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden />
        ) : (
          t.key > 0 && <SuccessCheck key={t.key} />
        )}
        <div>
          <p className="font-medium">{t.title}</p>
          {t.detail && <p className="text-sm text-sheet/70">{t.detail}</p>}
        </div>
      </div>
    </div>
  )
}
