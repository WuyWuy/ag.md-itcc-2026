import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'

// Light (Slate) is the default. Dark (Graphite) is a per-viewer choice kept in localStorage.

export type Theme = 'light' | 'dark'

const KEY = 'agmd.theme'
const listeners = new Set<() => void>()

const read = (): Theme => {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

let theme: Theme = read()

const apply = () => {
  if (theme === 'dark') document.documentElement.dataset.theme = 'dark'
  else delete document.documentElement.dataset.theme
}

// Runs on import, before the first render, so the page never flashes the other theme.
apply()

export function setTheme(next: Theme) {
  theme = next
  apply()
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // storage blocked: the choice lasts for this page only
  }
  listeners.forEach((l) => l())
}

/**
 * Switches theme with a ripple: the new theme spreads as a circle from `origin` (the toggle) over the page.
 * While it runs, every element's own colour transition is off, so the whole page changes at one speed.
 */
export function switchTheme(next: Theme, origin: { x: number; y: number }) {
  const root = document.documentElement
  root.dataset.vt = 'theme'
  const done = () => delete root.dataset.vt
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  if (!document.startViewTransition || reduced) {
    setTheme(next)
    requestAnimationFrame(() => requestAnimationFrame(done))
    return
  }

  root.style.setProperty('--vt-x', `${origin.x}px`)
  root.style.setProperty('--vt-y', `${origin.y}px`)
  const t = document.startViewTransition(() => flushSync(() => setTheme(next)))
  const feather = parseFloat(getComputedStyle(root).getPropertyValue('--vt-feather')) || 96
  const reach = Math.hypot(Math.max(origin.x, window.innerWidth - origin.x), Math.max(origin.y, window.innerHeight - origin.y))
  const pseudoElement = '::view-transition-new(root)'
  const running: Animation[] = []
  t.ready
    .then(() => {
      // The edge spreads fast and eases out; the revealed area comes into focus a little behind it.
      // No scale here: scaling the snapshot makes the whole page appear to shake.
      running.push(
        root.animate(
          { '--vt-r': ['0px', `${reach + feather}px`] },
          { duration: 600, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement, fill: 'forwards' },
        ),
        root.animate(
          { filter: ['blur(6px)', 'blur(0px)'] },
          { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement, fill: 'forwards' },
        ),
      )
    })
    .catch(done)
  t.finished.finally(() => {
    running.forEach((a) => a.cancel())
    done()
  })
}

export const useTheme = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => theme,
  )
