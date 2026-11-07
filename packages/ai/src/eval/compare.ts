import { z } from "zod";

// Pure helpers for the T12 eval: expected-answer format, line alignment, and the metrics.
// The answer format is the one agreed in T09 (eval/gold-cases/README.md).

export const ExpectedLine = z.object({
  rawText: z.string(),
  sku: z.string().nullable(), // null = "no single right product" (the AI should say unclear)
  qty: z.number().nullable(),
  shouldFlag: z.boolean(),
});
export type ExpectedLine = z.infer<typeof ExpectedLine>;

export const Expected = z.object({
  channel: z.enum(["TEXT", "IMAGE"]),
  receivedAt: z.string(),
  deliveryDate: z.string().nullable(),
  deliveryAddress: z.string().nullable(),
  orderFlags: z.array(z.string()),
  lines: z.array(ExpectedLine),
});
export type Expected = z.infer<typeof Expected>;

export function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

/** Word overlap between two texts, 0..1. */
export function similarity(a: string, b: string): number {
  const A = new Set(tokens(a));
  const B = new Set(tokens(b));
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter += 1;
  return inter / (A.size + B.size - inter);
}

/** For each expected line, the actual line that best matches its text (each actual line used once), or null. */
export function alignLines<A extends { rawText: string }>(expected: { rawText: string }[], actual: A[]): (A | null)[] {
  const used = new Set<number>();
  return expected.map((e, ei) => {
    let best = -1;
    let bestScore = 0;
    actual.forEach((a, ai) => {
      if (used.has(ai)) return;
      const score = similarity(e.rawText, a.rawText) + (ai === ei ? 0.01 : 0); // tie-break on position
      if (score > bestScore) {
        bestScore = score;
        best = ai;
      }
    });
    if (best >= 0 && bestScore > 0.2) {
      used.add(best);
      return actual[best] ?? null;
    }
    return null;
  });
}

/**
 * Lines the AI produced that match no line of the answer (an invented line, or a line added by an injected
 * instruction). alignLines only scores the lines the answer expects, so these would otherwise go unnoticed.
 */
export function extraLines<A extends { rawText: string }>(expected: { rawText: string }[], actual: A[]): A[] {
  const matched = new Set<A>(alignLines(expected, actual).filter((a): a is A => a !== null));
  return actual.filter((a) => !matched.has(a));
}

// Ignores case, punctuation and accents: the gold answers were cleaned up by a person ("Tyresö" vs "Tyreso", an added comma).
const squash = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");

/** "Storgatan 14 Uppsala" matches "Storgatan 14, Uppsala". Both null also counts as correct. */
export function addressMatches(expected: string | null, actual: string | null): boolean {
  if (expected === null || actual === null) return expected === actual;
  const e = squash(expected);
  const a = squash(actual);
  return e === a || e.includes(a) || a.includes(e);
}

export function sameSet(a: string[], b: string[]): boolean {
  return a.length === b.length && [...a].sort().join("|") === [...b].sort().join("|");
}

// ---------- per-line and summary metrics ----------

export interface LineResult {
  caseId: string;
  rawText: string;
  expectedSku: string | null;
  actualSku: string | null; // null = the AI said unclear / no match
  skuCorrect: boolean;
  qtyCorrect: boolean;
  shouldFlag: boolean;
  flagged: boolean;
  missing: boolean; // the AI produced no matching line at all
  /** Wrong (product or quantity) and nobody was warned: the dangerous case. */
  silentError: boolean;
}

export function scoreLine(
  caseId: string,
  exp: ExpectedLine,
  act: { matchedSku: string | null; qty: number | null; flags: string[] } | null,
): LineResult {
  if (!act) {
    return {
      caseId, rawText: exp.rawText, expectedSku: exp.sku, actualSku: null,
      skuCorrect: false, qtyCorrect: false, shouldFlag: exp.shouldFlag, flagged: false, missing: true, silentError: true,
    };
  }
  const skuCorrect = act.matchedSku === exp.sku;
  const qtyCorrect = act.qty === exp.qty;
  const flagged = act.flags.length > 0;
  return {
    caseId, rawText: exp.rawText, expectedSku: exp.sku, actualSku: act.matchedSku,
    skuCorrect, qtyCorrect, shouldFlag: exp.shouldFlag, flagged, missing: false,
    silentError: (!skuCorrect || !qtyCorrect) && !flagged,
  };
}

export interface Summary {
  lines: number;
  skuAccuracy: number;
  qtyAccuracy: number;
  flagPrecision: number | null; // of the lines we flagged, how many should have been
  flagRecall: number | null; // of the lines that should be flagged, how many we flagged
  silentErrors: number;
  silentErrorRate: number;
  missedFlags: number; // should be flagged, was not
  extraFlags: number; // flagged, but the answer says it was clear
  missingLines: number;
}

const ratio = (n: number, d: number) => (d === 0 ? null : n / d);

export function summarize(results: LineResult[]): Summary {
  const n = results.length;
  const flagged = results.filter((r) => r.flagged);
  const should = results.filter((r) => r.shouldFlag);
  const tp = results.filter((r) => r.flagged && r.shouldFlag).length;
  return {
    lines: n,
    skuAccuracy: n === 0 ? 0 : results.filter((r) => r.skuCorrect).length / n,
    qtyAccuracy: n === 0 ? 0 : results.filter((r) => r.qtyCorrect).length / n,
    flagPrecision: ratio(tp, flagged.length),
    flagRecall: ratio(tp, should.length),
    silentErrors: results.filter((r) => r.silentError).length,
    silentErrorRate: n === 0 ? 0 : results.filter((r) => r.silentError).length / n,
    missedFlags: results.filter((r) => r.shouldFlag && !r.flagged).length,
    extraFlags: results.filter((r) => r.flagged && !r.shouldFlag).length,
    missingLines: results.filter((r) => r.missing).length,
  };
}
