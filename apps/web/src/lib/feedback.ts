import { useEffect } from 'react'
import { SCAN_FEEDBACK, type ScanResult } from '@agmd/shared'

// D-006: every scan vibrates, beeps and flashes, so the picker notices a problem without looking at the screen.
// The patterns live in SCAN_FEEDBACK (@agmd/shared). iPhone Safari cannot vibrate, so there the beep has to get through.

type Sound = (typeof SCAN_FEEDBACK)[ScanResult]['sound']

// "Low" stays at 520 Hz with a square wave because a phone speaker plays little below that.
const BEEPS: Record<Sound, { type: OscillatorType; hz: number; ms: number; at: number }[]> = {
  ok: [{ type: 'sine', hz: 1800, ms: 90, at: 0 }],
  error: [
    { type: 'square', hz: 520, ms: 170, at: 0 },
    { type: 'square', hz: 520, ms: 170, at: 0.26 },
  ],
}
const LEVEL = 0.5
const EDGE_S = 0.005 // short fade at both ends, so a beep has no click

let audio: AudioContext | null = null

/** iOS only lets audio start inside a tap, and can suspend it again later, so this runs on every gesture. */
function unlockAudio() {
  try {
    // Safari's Audio Session API: "playback" keeps the beep audible when the iPhone's ring switch is on silent.
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
    if (session) session.type = 'playback'
    audio ??= new AudioContext()
    if (audio.state !== 'running') void audio.resume()
  } catch {
    // No Web Audio here. Vibration and colour still work.
  }
}

/** Keeps the beep available while a screen that scans is open. */
export function useAudioUnlock() {
  useEffect(() => {
    const events = ['touchend', 'click', 'keydown'] as const
    events.forEach((e) => window.addEventListener(e, unlockAudio, { capture: true, passive: true }))
    return () => events.forEach((e) => window.removeEventListener(e, unlockAudio, { capture: true }))
  }, [])
}

function beep(sound: Sound) {
  if (!audio) return
  if (audio.state !== 'running') void audio.resume()
  const now = audio.currentTime
  for (const b of BEEPS[sound]) {
    const from = now + b.at
    const to = from + b.ms / 1000
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = b.type
    osc.frequency.value = b.hz
    gain.gain.setValueAtTime(0, from)
    gain.gain.linearRampToValueAtTime(LEVEL, from + EDGE_S)
    gain.gain.setValueAtTime(LEVEL, to - EDGE_S)
    gain.gain.linearRampToValueAtTime(0, to)
    osc.connect(gain).connect(audio.destination)
    osc.start(from)
    osc.stop(to)
  }
}

/** Vibration and sound for one scan. The screen draws the colour flash from the same SCAN_FEEDBACK entry. */
export function giveFeedback(result: ScanResult) {
  const { vibrate, sound } = SCAN_FEEDBACK[result]
  navigator.vibrate?.(vibrate)
  beep(sound)
}
