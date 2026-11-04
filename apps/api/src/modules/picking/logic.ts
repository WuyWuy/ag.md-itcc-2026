import { DUPLICATE_SCAN_WINDOW_MS, type ScanResult } from "@agmd/shared";

// Pure CP2 rules (no database), so they are unit-tested in logic.test.ts.

/** What picking needs to know about one order line. */
export type PickLine = {
  id: string;
  lineNo: number;
  ean: string | null; // product EAN; null = no product or item without barcode
  barcoded: boolean;
  qty: number | null;
  pickedQty: number;
};

/**
 * Only lines with a barcoded product and a quantity are counted at CP2.
 * Items without barcode (timber, plasterboard) are out of scope (V1 slide 7) and never block closing.
 */
export function isCounted(l: PickLine): l is PickLine & { ean: string; qty: number } {
  return l.barcoded && l.ean !== null && l.qty !== null && l.qty > 0;
}

export type ScanDecision =
  | { result: "OK"; line: PickLine }
  | { result: "OVER"; line: PickLine }
  | { result: "DUPLICATE"; line: PickLine }
  | { result: "WRONG_ITEM"; line: null };

/**
 * Decides what one barcode read means for this order.
 * 1. EAN not on any counted line -> WRONG_ITEM (red; wins over duplicate, the item is wrong anyway).
 * 2. Same EAN read again within DUPLICATE_SCAN_WINDOW_MS of the previous read -> DUPLICATE (D-005), not counted.
 * 3. First line with this EAN that is still short -> OK (+1).
 * 4. Every line with this EAN is already full -> OVER, not counted.
 */
export function classifyScan(
  lines: PickLine[],
  code: string,
  previousSameCodeAt: Date | null,
  now: Date,
): ScanDecision {
  const matching = lines.filter((l) => isCounted(l) && l.ean === code);
  const first = matching[0];
  if (!first) return { result: "WRONG_ITEM", line: null };

  const open = matching.find((l) => l.pickedQty < (l.qty ?? 0));
  if (previousSameCodeAt && now.getTime() - previousSameCodeAt.getTime() < DUPLICATE_SCAN_WINDOW_MS) {
    return { result: "DUPLICATE", line: open ?? first };
  }
  if (open) return { result: "OK", line: open };
  return { result: "OVER", line: matching[matching.length - 1]! };
}

export type MissingLine = { lineId: string; lineNo: number; picked: number; ordered: number };

/** Counted lines that are still short. Non-empty => closing is blocked unless a written override is given. */
export function missingLines(lines: PickLine[]): MissingLine[] {
  return lines
    .filter(isCounted)
    .filter((l) => l.pickedQty < l.qty)
    .map((l) => ({ lineId: l.id, lineNo: l.lineNo, picked: l.pickedQty, ordered: l.qty }));
}

/** Whole-order progress over counted lines, e.g. { picked: 18, ordered: 20 }. */
export function progress(lines: PickLine[]) {
  const counted = lines.filter(isCounted);
  return {
    picked: counted.reduce((n, l) => n + Math.min(l.pickedQty, l.qty), 0),
    ordered: counted.reduce((n, l) => n + l.qty, 0),
  };
}

/** Ready-to-show text for the Pick screen. `name` = product name, null for an unknown EAN. */
export function scanMessage(result: ScanResult, name: string | null, code: string, picked: number, ordered: number) {
  const count = `${name}: ${picked}/${ordered}`;
  switch (result) {
    case "OK":
      return count;
    case "WRONG_ITEM":
      return name ? `Wrong item: ${name} is not in this order` : `Wrong item: ${code} is not in this order`;
    case "DUPLICATE":
      return `Same code read twice, not counted. ${count}`;
    case "OVER":
      return `Too many: ${count} already picked`;
  }
}
