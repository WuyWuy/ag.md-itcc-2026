import { useCallback, useEffect, useRef, useState } from 'react'
import type { IScannerControls } from '@zxing/browser'
import { createScanGate } from './scanGate'

export type CameraStatus = 'off' | 'starting' | 'on' | 'insecure' | 'denied' | 'none' | 'failed'

const VIDEO: MediaTrackConstraints = {
  facingMode: { ideal: 'environment' },
  width: { ideal: 1280 },
  height: { ideal: 720 },
}

/**
 * Reads EAN barcodes from the back camera into `onCode`, one call per bag (see scanGate.ts).
 * ZXing loads only when the camera opens, so the order desk screens never download it.
 * Browsers only give camera access on HTTPS or localhost: `npm run dev:web:phone` (apps/web/README.md).
 */
export function useBarcodeCamera(onCode: (code: string) => void) {
  const video = useRef<HTMLVideoElement>(null)
  const [status, setStatus] = useState<CameraStatus>('off')
  const controls = useRef<IScannerControls | null>(null)
  const wakeLock = useRef<WakeLockSentinel | null>(null)
  const session = useRef(0) // a newer session makes a camera that is still opening close itself
  const wanted = useRef(false) // the picker turned it on, so it comes back after the phone locks or the tab changes
  const latestOnCode = useRef(onCode)

  useEffect(() => {
    latestOnCode.current = onCode
  })

  const release = useCallback(() => {
    session.current += 1
    controls.current?.stop()
    controls.current = null
    void wakeLock.current?.release().catch(() => {})
    wakeLock.current = null
  }, [])

  const open = useCallback(async () => {
    release()
    const mine = session.current
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('insecure')
      return
    }
    setStatus('starting')
    try {
      const [{ BrowserMultiFormatReader }, { BarcodeFormat, DecodeHintType }] = await Promise.all([
        import('@zxing/browser'),
        import('@zxing/library'),
      ])
      const hints = new Map<typeof DecodeHintType.POSSIBLE_FORMATS | typeof DecodeHintType.TRY_HARDER, unknown>([
        [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]],
        [DecodeHintType.TRY_HARDER, true],
      ])
      const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 100, delayBetweenScanSuccess: 100 })
      const gate = createScanGate()
      const opened = await reader.decodeFromConstraints({ audio: false, video: VIDEO }, video.current!, (result) => {
        if (!result) return
        const code = result.getText()
        if (gate(code, performance.now())) latestOnCode.current(code)
      })
      if (mine !== session.current) {
        opened.stop()
        return
      }
      controls.current = opened
      setStatus('on')
      // Hands are full while scanning, so nothing else keeps the screen awake. Not available everywhere: fine without it.
      wakeLock.current = (await navigator.wakeLock?.request('screen').catch(() => null)) ?? null
    } catch (err) {
      if (mine !== session.current) return
      const name = err instanceof DOMException ? err.name : ''
      setStatus(name === 'NotAllowedError' ? 'denied' : name === 'NotFoundError' || name === 'OverconstrainedError' ? 'none' : 'failed')
    }
  }, [release])

  const start = useCallback(() => {
    wanted.current = true
    void open()
  }, [open])

  const stop = useCallback(() => {
    wanted.current = false
    release()
    setStatus('off')
  }, [release])

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') release()
      else if (wanted.current) void open()
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      wanted.current = false
      release()
    }
  }, [open, release])

  return { video, status, start, stop }
}
