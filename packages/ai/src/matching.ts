import Fuse from "fuse.js";
import type { MatchCandidate, Product } from "@agmd/shared";

// Top-5 candidates for a line of order text. Fuzzy search (Fuse.js) plus a token-overlap boost so
// that short Swedish forms ("gips 13") still find compound names ("Gipsskiva 13 mm").
// score is a SEARCH score in 0..1, not model confidence.

const MIN_SCORE = 0.25;

function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N},.x]+/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

// Dimension tokens: "45x95" -> [45, 95], "2,8x75" -> [2.8, 75], "75mm" -> [75], "13x900x2400" -> [13, 900, 2400].
function numbers(token: string): number[] | null {
  if (!/^\d/.test(token)) return null;
  const parts = token.replace(/(mm|cm|kg|m2|m|l|st)$/, "").split("x");
  const nums = parts.map((p) => Number(p.replace(",", ".")));
  return nums.every((n) => Number.isFinite(n)) ? nums : null;
}

// How well one query word matches one catalog word (0..1). Graded, so an exact word beats a partial one.
function tokenSim(q: string, n: string): number {
  if (q === n) return 1;
  const qn = numbers(q);
  if (qn) {
    const nn = numbers(n);
    return nn && qn.every((x) => nn.includes(x)) ? 1 : 0; // every size the customer wrote must be in the product
  }
  if (q.length >= 3 && n.startsWith(q)) return 0.9; // "gips" -> "gipsskiva"
  if (q.length >= 4 && n.includes(q)) return 0.8; // "spackel" -> "finspackel"
  if (n.length >= 4 && q.endsWith(n)) return 0.6; // Swedish compound, head word last: "gaffatejp" -> "tejp"
  if (n.length >= 4 && q.startsWith(n)) return 0.6; // "gipsskruv" -> "gips": weaker, the query is more specific
  return 0;
}

function tokenScore(query: string[], name: string[]): number {
  if (query.length === 0) return 0;
  let total = 0;
  for (const q of query) total += Math.max(0, ...name.map((n) => tokenSim(q, n)));
  return total / query.length;
}

export function matchCandidates(productText: string, catalog: Product[], limit = 5): MatchCandidate[] {
  const query = productText.trim();
  if (!query || catalog.length === 0) return [];

  const fuse = new Fuse(catalog, {
    keys: [
      { name: "nameSv", weight: 0.6 },
      { name: "aliases", weight: 0.3 }, // words customers actually write ("gips", "reglar")
      { name: "sku", weight: 0.1 },
    ],
    includeScore: true,
    ignoreLocation: true,
    threshold: 0.5,
    minMatchCharLength: 2,
  });
  const fuzzy = new Map<string, number>();
  for (const r of fuse.search(query)) fuzzy.set(r.item.sku, 1 - (r.score ?? 1));

  const q = tokens(query);
  return catalog
    .map((p) => {
      const byTokens = tokenScore(q, tokens(`${p.nameSv} ${p.aliases.join(" ")}`)) * 0.95;
      // Fuzzy only rescues misspellings ("cemnet"); it is capped so it cannot outrank real word matches.
      const score = Math.max((fuzzy.get(p.sku) ?? 0) * 0.8, byTokens);
      return { sku: p.sku, nameSv: p.nameSv, score: Math.round(score * 100) / 100 };
    })
    .filter((c) => c.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export interface CodeScan {
  /** Catalog products named by an EAN-13 or SKU written in the line. */
  found: Product[];
  /** Code-looking tokens (13-digit number or SKU-style "ABC-12-3") that are not in the catalog. */
  unknown: string[];
}

/** Finds product codes written in a line (tables often have an "Art.nr" column). Plain code, no model. */
export function scanCodes(text: string, catalog: Product[]): CodeScan {
  const found = new Map<string, Product>();
  const unknown: string[] = [];
  const eans = text.match(/(?<!\d)\d{13}(?!\d)/g) ?? [];
  // A SKU contains a digit ("CEM-35", "SKR-99-120"). Hyphenated words ("OSB-skiva", "OSB-plader") are not codes.
  const skus = (text.match(/\b[A-Za-z]{2,}(?:-[A-Za-z0-9]+)+\b/g) ?? []).filter((t) => /\d/.test(t));
  for (const e of eans) {
    const p = catalog.find((x) => x.ean === e);
    if (p) found.set(p.sku, p);
    else unknown.push(e);
  }
  for (const s of skus) {
    const p = catalog.find((x) => x.sku.toLowerCase() === s.toLowerCase());
    if (p) found.set(p.sku, p);
    else unknown.push(s);
  }
  return { found: [...found.values()], unknown };
}

const QTY_UNITS =
  "st|stk|styck|stycken|säck\\w*|sack\\w*|sæk|sække|sk|förp\\w*|forp|paket|pakke|pakker|pkt|pk|ask\\w*|hink\\w*|burk\\w*|rull\\w*|ruller|pall\\w*|kart\\w*|låda|lådor|kasse|kasser|m2|m²|m|kg|l|lpm";
const APPROX_WORDS = /(?<!\p{L})(ca|c:a|cirka|circa|omkring|ungefär|ungefar|några|nagra|nogle|et par|ett par|runt)(?!\p{L})/iu;
const BETWEEN = /\bmellan\s+\d+([.,]\d+)?\s+och\s+\d+/i;
const RANGE_WITH_UNIT = new RegExp(
  `(?<![\\p{L}\\d,.x-])\\d+([.,]\\d+)?\\s*[-–]\\s*\\d+([.,]\\d+)?\\s*(${QTY_UNITS})(?![\\p{L}\\d])`,
  "iu",
);
const RANGE_AT_START = /^\s*\d+\s*[-–]\s*\d+\b(?!\s*(mm|cm|x))/i;

/** "10-15 säckar", "10-15 m2", "mellan 10 och 15": a range. The quantity is unknown, so code stores none. */
export function isQtyRange(rawLine: string): boolean {
  return BETWEEN.test(rawLine) || RANGE_WITH_UNIT.test(rawLine) || RANGE_AT_START.test(rawLine);
}

/**
 * "ca 20", "cirka", "omkring", "några", "nogle", "ett par", "~20", or a range: the exact quantity is not
 * known, so a person confirms it. A size such as "sand 0-8" has no unit after it and is not a range.
 */
export function isApproximateQty(rawLine: string): boolean {
  return APPROX_WORDS.test(rawLine) || /~\s*\d/.test(rawLine) || isQtyRange(rawLine);
}

/**
 * True when every word and size of the product name appears in the line ("Cement 25 kg" covers the
 * product "Cement 25 kg" but not "Vit cement 25 kg", which has an extra word the customer did not write).
 */
export function coversFullName(productText: string, nameSv: string): boolean {
  const q = tokens(productText);
  const n = tokens(nameSv);
  return n.length > 0 && n.every((t) => q.some((w) => tokenSim(w, t) >= 0.95));
}
