import type { LineFlag } from "@agmd/shared";

// Hard rules done by plain code, not by the model (unit normalisation, quantity checks).

const UNIT_ALIASES: Record<string, string> = {
  st: "st", styck: "st", stycken: "st",
  "förp": "förp", forp: "förp", "förpackning": "förp", paket: "förp", pkt: "förp", ask: "förp", askar: "förp",
  "säck": "säck", "säckar": "säck", sack: "säck", sackar: "säck", sk: "säck",
  "låda": "låda", "lådor": "låda", kartong: "låda", kartonger: "låda", kart: "låda",
  hink: "hink", hinkar: "hink",
  burk: "burk", burkar: "burk",
  "sække": "säck", "sæk": "säck", "sække.": "säck",
  stk: "st", "stk.": "st",
  pakker: "förp", pakke: "förp", "pk": "förp",
  ruller: "rulle",
  "kasse": "låda", "kasser": "låda",
  rulle: "rulle", rullar: "rulle", rul: "rulle", rull: "rulle",
  m: "m", m2: "m2", "m²": "m2", kg: "kg", l: "l",
  pall: "pall", pallar: "pall",
};

/** "sk" -> "säck", "kart." -> "låda", "pkt" -> "förp". Unknown units come back lowercased, unchanged. */
export function normalizeUnit(raw: string | null): string | null {
  if (!raw) return null;
  const key = raw.trim().toLowerCase().replace(/\.$/, "");
  return UNIT_ALIASES[key] ?? key;
}

const MAX_NORMAL_QTY = 500;

export interface QtyCheck {
  qty: number | null;
  flags: LineFlag[];
}

/**
 * DraftOrderLine.qty is a positive integer. Missing, fractional, zero or very large quantities
 * cannot be trusted, so they are flagged for the reviewer. Fractions are not stored (qty = null);
 * the reviewer sees the original text in rawText.
 * (There is no MISSING_QTY / NON_INTEGER_QTY flag in the contract yet; QTY_OUT_OF_RANGE is reused.)
 */
export function checkQuantity(quantity: number | null): QtyCheck {
  if (quantity === null) return { qty: null, flags: ["QTY_OUT_OF_RANGE"] };
  if (!Number.isInteger(quantity)) return { qty: null, flags: ["QTY_OUT_OF_RANGE"] };
  if (quantity <= 0 || quantity > MAX_NORMAL_QTY) return { qty: quantity > 0 ? quantity : null, flags: ["QTY_OUT_OF_RANGE"] };
  return { qty: quantity, flags: [] };
}

export function isValidIsoDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}
