import type { LineFlag, OrderFlag } from "@agmd/shared";

// Hard rules in plain code (no AI). Pure functions: easy to test, same answer every time.
// Intake runs them on every new line; the review PATCH re-runs them after a human edit.

/** Quantity allowed on one line without a human double-check. Outside this range -> QTY_OUT_OF_RANGE. */
export const QTY_RANGE = { min: 1, max: 500 } as const;

// Ways customers write each catalog unit -> the catalog unit. Keys are lowercase, without trailing "."
const UNIT_SYNONYMS: Record<string, string> = {
  säck: "säck", säckar: "säck", sack: "säck", sackar: "säck", "säck.": "säck",
  st: "st", styck: "st", stycken: "st", stk: "st", pcs: "st",
  förp: "förp", förpackning: "förp", förpackningar: "förp", pkt: "förp", paket: "förp", ask: "förp", askar: "förp",
  rulle: "rulle", rullar: "rulle", rl: "rulle",
  hink: "hink", hinkar: "hink",
  burk: "burk", burkar: "burk",
  tub: "tub", tuber: "tub", patron: "tub", patroner: "tub",
  lpm: "lpm", löpmeter: "lpm", m: "lpm", meter: "lpm",
  ton: "ton", t: "ton",
  par: "par",
};

/** "Säckar" -> "säck", "pkt." -> "förp". Unknown words come back lowercased so they still compare. */
export function normalizeUnit(unit: string): string {
  const u = unit.trim().toLowerCase().replace(/\.$/, "");
  return UNIT_SYNONYMS[u] ?? u;
}

export type LineRuleInput = {
  /** Catalog product the line points to, or null when nothing matched. */
  product: { unit: string } | null;
  /** True when a SKU was given (by AI, webshop or human) but it is not in the catalog. */
  skuGivenButUnknown: boolean;
  qty: number | null;
  unit: string | null;
};

export function checkLine(line: LineRuleInput): LineFlag[] {
  const flags: LineFlag[] = [];
  if (line.skuGivenButUnknown) flags.push("UNKNOWN_SKU");
  if (line.product && line.unit && normalizeUnit(line.unit) !== normalizeUnit(line.product.unit)) {
    flags.push("UNIT_MISMATCH");
  }
  if (line.qty === null) flags.push("MISSING_QTY");
  else if (line.qty < QTY_RANGE.min || line.qty > QTY_RANGE.max) flags.push("QTY_OUT_OF_RANGE");
  return flags;
}

export type OrderRuleInput = { deliveryDate: string | null; deliveryAddress: string | null };

export function checkOrder(order: OrderRuleInput): OrderFlag[] {
  const flags: OrderFlag[] = [];
  if (!order.deliveryDate) flags.push("MISSING_DELIVERY_DATE");
  if (!order.deliveryAddress?.trim()) flags.push("MISSING_DELIVERY_ADDRESS");
  return flags;
}

/** A quantity that is not a whole number already has its own flag; do not also say it is "missing". */
export function dropRedundantQtyFlags(flags: LineFlag[]): LineFlag[] {
  return flags.includes("NON_INTEGER_QTY") ? flags.filter((f) => f !== "MISSING_QTY") : flags;
}

/** Keeps the order of `a`, adds anything new from `b`. Used to merge AI flags with rule flags. */
export function mergeFlags<T extends string>(a: readonly T[], b: readonly T[]): T[] {
  return [...new Set([...a, ...b])];
}
