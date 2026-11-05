/** One LINE_EDITED audit event. `payload` holds { lineNo, before, after } (see editLine in orders/service.ts). */
export type LineEditEvent = { orderId: string | null; payload: unknown };

type LineValue = { sku: string | null; qty: number | null; unit: string | null };
type LineEditPayload = { lineNo: number; before: LineValue; after: LineValue };

const sameValue = (a: LineValue, b: LineValue) => a.sku === b.sku && a.qty === b.qty && a.unit === b.unit;

/**
 * CP1: how many lines a person really changed. Pass events oldest first.
 * Compares each line's first value with its last, so three edits of one line count once, and a line that
 * was only confirmed, or edited and changed back, does not count.
 */
export function countCorrectedLines(events: LineEditEvent[]): number {
  const lines = new Map<string, { first: LineValue; last: LineValue }>();
  for (const { orderId, payload } of events) {
    const { lineNo, before, after } = payload as LineEditPayload;
    const key = `${orderId}:${lineNo}`;
    const line = lines.get(key);
    if (line) line.last = after;
    else lines.set(key, { first: before, last: after });
  }
  return [...lines.values()].filter((l) => !sameValue(l.first, l.last)).length;
}
