import { useEffect, useRef, useState } from 'react'
import type { Country } from '@agmd/shared'
import { mockCountryConfigs } from '@agmd/shared'
import { ChartNoAxesColumn, ChevronDown, Inbox, Moon, ScanBarcode, Settings, Sun, Truck, X } from 'lucide-react'
import { DEPOTS } from '../data/demo'
import { actions, PEOPLE, useStore } from '../data/store'
import { LANGS, setLang, useLang, useT } from '../lib/i18n'
import { href, useRoute } from '../lib/router'
import { switchTheme, useTheme } from '../lib/theme'
import { cx, SegmentedTabs } from './ui'

const checkpointsOf = (c: Country) => mockCountryConfigs.find((x) => x.country === c)?.enabledCheckpoints ?? []

const ICON_BUTTON =
  'relative hidden size-10 cursor-pointer place-items-center rounded-full text-ink-2 sm:grid transition-[background-color,color,scale] duration-150 hover:bg-ink/[0.07] hover:text-ink active:scale-[0.96]'

/** Both icons stay mounted and cross-fade, so the swap animates in and out without a motion library. */
function ThemeToggle() {
  const t = useT()
  const theme = useTheme()
  const dark = theme === 'dark'
  const icon =
    'theme-icon absolute size-[18px] transition-[opacity,scale,filter] duration-[var(--duration-fast)] ease-in-out motion-reduce:transition-none'
  return (
    <button
      type="button"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        switchTheme(dark ? 'light' : 'dark', { x: r.left + r.width / 2, y: r.top + r.height / 2 })
      }}
      aria-label={dark ? t.toLight : t.toDark}
      className={ICON_BUTTON}
    >
      <Moon className={cx(icon, dark ? 'scale-25 opacity-0 blur-[var(--blur-small)]' : 'scale-100 opacity-100 blur-0')} strokeWidth={2} aria-hidden />
      <Sun className={cx(icon, dark ? 'scale-100 opacity-100 blur-0' : 'scale-25 opacity-0 blur-[var(--blur-small)]')} strokeWidth={2} aria-hidden />
    </button>
  )
}

type DialogState = 'closed' | 'open' | 'closing'

/** Settings window: a native <dialog> (top layer, focus trap, Esc) animated with the transitions-dev modal recipe. */
function SettingsDialog() {
  const t = useT()
  const lang = useLang()
  const [state, setState] = useState<DialogState>('closed')
  const dialog = useRef<HTMLDialogElement>(null)

  const open = () => {
    const d = dialog.current
    if (!d) return
    d.showModal()
    setState('closed')
    // Next frame, so the dialog paints at its resting scale before transitioning in.
    requestAnimationFrame(() => setState('open'))
  }

  const close = () => {
    setState('closing')
    window.setTimeout(() => {
      dialog.current?.close()
      setState('closed')
    }, 150)
  }

  useEffect(() => {
    const d = dialog.current
    if (!d) return
    const onCancel = (e: Event) => {
      e.preventDefault()
      close()
    }
    d.addEventListener('cancel', onCancel)
    return () => d.removeEventListener('cancel', onCancel)
  }, [])

  return (
    <>
      <button type="button" aria-label={t.settings} aria-haspopup="dialog" onClick={open} className={ICON_BUTTON}>
        <Settings className="size-[18px]" strokeWidth={2} aria-hidden />
      </button>

      <dialog
        ref={dialog}
        className="settings-dialog"
        data-state={state}
        aria-labelledby="settings-title"
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        <div className="flex min-h-full items-center justify-center p-4" onClick={(e) => e.target === e.currentTarget && close()}>
          <div
            className={cx(
              't-modal w-full max-w-[520px] rounded-[var(--radius-sheet)] bg-sheet text-ink shadow-[var(--shadow-float)]',
              state === 'open' && 'is-open',
              state === 'closing' && 'is-closing',
            )}
          >
            <div className="flex items-center justify-between gap-4 border-b border-line py-3 pr-3 pl-6">
              <h2 id="settings-title" className="text-lg font-semibold">
                {t.settings}
              </h2>
              <button
                type="button"
                aria-label={t.close}
                onClick={close}
                className="grid size-10 cursor-pointer place-items-center rounded-full text-ink-2 transition-[background-color,color,scale] duration-150 hover:bg-ink/[0.07] hover:text-ink active:scale-[0.96]"
              >
                <X className="size-[18px]" strokeWidth={2} aria-hidden />
              </button>
            </div>

            <div className="px-6 pt-5 pb-6">
              <p className="text-[13px] font-medium text-ink-3">{t.general}</p>
              <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-medium">{t.languageLabel}</p>
                  <p className="mt-0.5 text-sm text-ink-3">{t.languageHint}</p>
                </div>
                <div className="shrink-0">
                  <SegmentedTabs label={t.language} value={lang} onChange={setLang} options={LANGS} />
                </div>
              </div>
            </div>

            <p className="border-t border-line px-6 py-3.5 text-[13px] text-ink-3">{t.savedOnDevice}</p>
          </div>
        </div>
      </dialog>
    </>
  )
}

export function TopBar() {
  const t = useT()
  const { country, person } = useStore()
  const route = useRoute()
  const picker = person.role === 'PICKER'
  const loader = person.role === 'LOADER'
  const supervisor = person.role === 'SUPERVISOR'
  const home = href(picker ? { name: 'pick' } : loader ? { name: 'load' } : supervisor ? { name: 'overview' } : { name: 'inbox' })
  const atHome = picker ? route.name !== 'picking' : loader ? route.name !== 'loading' : supervisor ? route.name !== 'timeline' : route.name === 'inbox'

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-shell/85 text-ink backdrop-blur-md vt-topbar">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:gap-6 sm:px-6">
        <a href={home} className="flex items-baseline gap-2.5 rounded-md">
          <span className="text-[17px] font-bold tracking-[-0.02em]">ag.md</span>
          <span className="hidden text-sm text-ink-2 sm:inline">{DEPOTS[country]}</span>
        </a>

        <nav className="hidden items-center gap-1 sm:flex" aria-label="Main">
          <a
            href={home}
            aria-current={atHome ? 'page' : undefined}
            className={cx(
              'inline-flex h-9 items-center gap-2 rounded-full px-3 text-sm font-medium transition-colors duration-150',
              atHome ? 'bg-ink/[0.07] text-ink' : 'text-ink-2 hover:text-ink',
            )}
          >
            {picker ? (
              <ScanBarcode className="size-4" strokeWidth={2} aria-hidden />
            ) : loader ? (
              <Truck className="size-4" strokeWidth={2} aria-hidden />
            ) : supervisor ? (
              <ChartNoAxesColumn className="size-4" strokeWidth={2} aria-hidden />
            ) : (
              <Inbox className="size-4" strokeWidth={2} aria-hidden />
            )}
            <span className="max-sm:sr-only">{picker ? t.pickList : loader ? t.loadList : supervisor ? t.overview : t.inbox}</span>
          </a>
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <span className="rounded-full bg-ink/[0.06] px-2 py-1 text-xs font-medium text-ink-2 lg:px-2.5">
            <span className="lg:hidden">{t.demo}</span>
            <span className="max-lg:hidden">{t.demoData}</span>
          </span>

          <SegmentedTabs<Country>
            label={t.countryLabel}
            value={country}
            onChange={actions.setCountry}
            options={(['SE', 'DK', 'NO'] as const).map((c) => ({
              value: c,
              label: c,
              title: `${t.country[c]}: ${checkpointsOf(c).join(', ')}`,
            }))}
          />

          <div className="flex items-center gap-1">
            <ThemeToggle />
            <SettingsDialog />
          </div>

          <label className="relative flex h-10 items-center rounded-full bg-sheet pr-8 pl-1 sm:pr-9 shadow-[0_0_0_1px_var(--color-edge)] transition-colors duration-150 hover:bg-hover">
            <span className="sr-only">{t.actingAs}</span>
            <span
              aria-hidden
              className="grid size-8 place-items-center rounded-full bg-primary text-[13px] font-semibold text-on-primary"
            >
              {person.name[0]}
            </span>
            <select
              className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
              value={person.name}
              onChange={(e) => actions.setPerson(PEOPLE.find((p) => p.name === e.target.value)!)}
            >
              {PEOPLE.map((p) => (
                <option key={p.name} value={p.name}>
                  {p.name}, {t.role[p.role]}
                </option>
              ))}
            </select>
            <span className="pl-2.5 text-sm leading-tight max-sm:sr-only">
              <span className="font-medium">{person.name}</span>
              <span className="hidden text-ink-3 md:inline"> · {t.role[person.role]}</span>
            </span>
            <ChevronDown className="pointer-events-none absolute right-3 size-4 text-ink-3" strokeWidth={2} aria-hidden />
          </label>
        </div>
      </div>
    </header>
  )
}
