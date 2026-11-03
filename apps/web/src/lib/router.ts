import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// Hash routes: #/inbox, #/review/:orderId

export type Route = { name: 'inbox' } | { name: 'review'; orderId: string }

const parse = (hash: string): Route => {
  const m = hash.match(/^#\/review\/(.+)$/)
  return m ? { name: 'review', orderId: decodeURIComponent(m[1]!) } : { name: 'inbox' }
}

let current = parse(window.location.hash)
const listeners = new Set<() => void>()

// Route changes run inside a view transition (transitions-dev "Page side-by-side"), so the old page
// slides out while the new one slides in. Opening a review is "forward", anything else is "back".
window.addEventListener('hashchange', () => {
  const next = parse(window.location.hash)
  const commit = () => {
    current = next
    listeners.forEach((l) => l())
    window.scrollTo(0, 0)
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced) return commit()
  document.documentElement.dataset.nav = next.name === 'review' ? 'forward' : 'back'
  document.startViewTransition(() => flushSync(commit))
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useRoute = () => useSyncExternalStore(subscribe, () => current)

export const href = (r: Route) => (r.name === 'review' ? `#/review/${encodeURIComponent(r.orderId)}` : '#/inbox')

export const navigate = (r: Route) => {
  window.location.hash = href(r)
}
