import type { Country } from '@agmd/shared'

// Depot-local time: an order desk in Stockholm reads Stockholm time, whatever the laptop is set to.
const TZ: Record<Country, string> = { SE: 'Europe/Stockholm', DK: 'Europe/Copenhagen', NO: 'Europe/Oslo' }

export function clock(iso: string, country: Country, locale: string) {
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: TZ[country] }).format(new Date(iso))
}

/** "5 Nov", in the depot's time zone. */
export function shortDay(iso: string, country: Country, locale: string) {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: TZ[country] }).format(new Date(iso))
}

export function received(iso: string, country: Country, locale: string, yesterdayWord: string, today = new Date()) {
  const fmt = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ[country] }).format(d)
  const day = fmt(new Date(iso))
  if (day === fmt(today)) return clock(iso, country, locale)
  const yesterday = new Date(today.getTime() - 86_400_000)
  if (day === fmt(yesterday)) return `${yesterdayWord} ${clock(iso, country, locale)}`
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: TZ[country] }).format(new Date(iso))
}

export function deliveryDay(date: string, locale: string) {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  )
}

/** "07:00–09:00", "Before 09:00", "After 13:00", or null when the customer gave no time. */
export function deliveryWindow(
  from: string | null,
  to: string | null,
  words: { timeBefore: (t: string) => string; timeAfter: (t: string) => string },
) {
  if (from && to) return `${from}–${to}`
  if (from) return words.timeAfter(from)
  if (to) return words.timeBefore(to)
  return null
}

export function seconds(ms: number, locale: string) {
  return (ms / 1000).toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
}
