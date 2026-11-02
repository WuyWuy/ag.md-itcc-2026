import type { ScanResult } from "./enums";

/** D-005: the same EAN read again within this window counts as DUPLICATE (scanner double-read), not as one more unit. */
export const DUPLICATE_SCAN_WINDOW_MS = 1500;

/**
 * D-006: what the phone does after each scan, so the picker notices a problem without looking at the screen.
 * - vibrate: pattern for navigator.vibrate() in ms (vibrate, pause, vibrate…). Works on Android Chrome;
 *   iPhone Safari has NO vibration API, so the sound is the fallback there.
 * - sound: short beep type the web app plays (ok = 1 short high beep, error = 2 low beeps).
 * - color: background flash on the Pick screen.
 */
export const SCAN_FEEDBACK: Record<
  ScanResult,
  { vibrate: number[]; sound: "ok" | "error"; color: "green" | "red" | "orange" }
> = {
  OK: { vibrate: [60], sound: "ok", color: "green" },
  WRONG_ITEM: { vibrate: [200, 100, 200, 100, 200], sound: "error", color: "red" },
  DUPLICATE: { vibrate: [120, 80, 120], sound: "error", color: "orange" },
  OVER: { vibrate: [200, 100, 200, 100, 200], sound: "error", color: "red" },
};
