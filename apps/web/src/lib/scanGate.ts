import { DUPLICATE_SCAN_WINDOW_MS } from '@agmd/shared'

// The camera reads a barcode many times a second for as long as it stays in frame, and all bags of one product
// share one EAN (D-005), so every read cannot be one more unit. There is no undo for a counted scan, so the gate
// errs on the side of not counting: the picker hears nothing and scans again.
//
// A code passes when it has been read twice in a row (one read alone can be a misread) and then stays silent until
// it has been out of frame for the whole window. The window equals the API's duplicate window, so the camera never
// causes a DUPLICATE. Only a hand scanner or typed input, which skip this gate, can get one.

export function createScanGate(rearmMs = DUPLICATE_SCAN_WINDOW_MS) {
  const sightings = new Map<string, { lastAt: number; sent: boolean }>()

  /** Call with every read. True = this read should be sent to the API. */
  return (code: string, now: number): boolean => {
    const sighting = sightings.get(code)
    if (!sighting || now - sighting.lastAt >= rearmMs) {
      sightings.set(code, { lastAt: now, sent: false })
      return false
    }
    sighting.lastAt = now
    if (sighting.sent) return false
    sighting.sent = true
    return true
  }
}
