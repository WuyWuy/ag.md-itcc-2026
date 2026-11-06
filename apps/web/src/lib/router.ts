import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// Hash routes: #/inbox, #/review/:orderId, #/pick, #/pick/:orderId, #/load, #/load/:orderId

export type Route =
  | { name: 'inbox' }
  | { name: 'review'; orderId: string }
  | { name: 'pick' }
  | { name: 'picking'; orderId: string }
  | { name: 'load' }
  | { name: 'loading'; orderId: string }

const parse = (hash: string): Route => {
  const review = hash.match(/^#\/review\/(.+)$/)
  if (review) return { name: 'review', orderId: decodeURIComponent(review[1]!) }
  const picking = hash.match(/^#\/pick\/(.+)$/)
  if (picking) return { name: 'picking', orderId: decodeURIComponent(picking[1]!) }
  const loading = hash.match(/^#\/load\/(.+)$/)
  if (loading) return { name: 'loading', orderId: decodeURIComponent(loading[1]!) }
  if (hash === '#/load') return { name: 'load' }
  return hash === '#/pick' ? { name: 'pick' } : { name: 'inbox' }
}

let current = parse(window.location.hash)
const listeners = new Set<() => void>()

// Route changes run inside a view transition (transitions-dev "Page side-by-side"), so the old page
// slides out while the new one slides in. Opening one order is "forward", anything else is "back".
window.addEventListener('hashchange', () => {
  const next = parse(window.location.hash)
  const commit = () => {
    current = next
    listeners.forEach((l) => l())
    window.scrollTo(0, 0)
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!document.startViewTransition || reduced) return commit()
  document.documentElement.dataset.nav = next.name === 'review' || next.name === 'picking' || next.name === 'loading' ? 'forward' : 'back'
  document.startViewTransition(() => flushSync(commit))
})

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useRoute = () => useSyncExternalStore(subscribe, () => current)

export const href = (r: Route) => {
  switch (r.name) {
    case 'inbox':
      return '#/inbox'
    case 'review':
      return `#/review/${encodeURIComponent(r.orderId)}`
    case 'pick':
      return '#/pick'
    case 'picking':
      return `#/pick/${encodeURIComponent(r.orderId)}`
    case 'load':
      return '#/load'
    case 'loading':
      return `#/load/${encodeURIComponent(r.orderId)}`
  }
}

export const navigate = (r: Route) => {
  window.location.hash = href(r)
}
