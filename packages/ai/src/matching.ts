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

/**
 * True when every word and size of the product name appears in the line ("Cement 25 kg" covers the
 * product "Cement 25 kg" but not "Vit cement 25 kg", which has an extra word the customer did not write).
 */
export function coversFullName(productText: string, nameSv: string): boolean {
  const q = tokens(productText);
  const n = tokens(nameSv);
  return n.length > 0 && n.every((t) => q.some((w) => tokenSim(w, t) >= 0.95));
}
