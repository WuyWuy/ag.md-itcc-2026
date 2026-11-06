import { useEffect, useRef, useState } from 'react'

export type Resource<T> = {
  data: T | null
  error: unknown
  loading: boolean
  retry: () => void
}

/**
 * Loads data for a read-only screen. A new `key` loads again and keeps the old data on screen until the answer comes,
 * so the page does not jump. An answer that arrives after the key changed is dropped. Coming back to the tab refreshes
 * in the background, the same way the order store does, and a failed refresh keeps what is shown.
 */
export function useResource<T>(load: () => Promise<T>, key: string): Resource<T> {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<{ data: T | null; error: unknown; token: string | null }>({ data: null, error: null, token: null })
  const token = `${key}#${attempt}`

  const latestLoad = useRef(load)
  useEffect(() => {
    latestLoad.current = load
  })

  useEffect(() => {
    let active = true
    let waiting = true
    latestLoad.current().then(
      (data) => {
        waiting = false
        if (active) setSettled({ data, error: null, token })
      },
      (error: unknown) => {
        waiting = false
        if (active) setSettled({ data: null, error, token })
      },
    )
    const refresh = () => {
      if (waiting) return
      latestLoad.current().then(
        (data) => {
          if (active) setSettled({ data, error: null, token })
        },
        () => {},
      )
    }
    window.addEventListener('focus', refresh)
    return () => {
      active = false
      window.removeEventListener('focus', refresh)
    }
  }, [token])

  const loading = settled.token !== token
  return { data: settled.data, error: loading ? null : settled.error, loading, retry: () => setAttempt((a) => a + 1) }
}
