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

function tokenScore(query: string[], name: string[]): number {
  if (query.length === 0) return 0;
  let hit = 0;
  for (const q of query) {
    const isNumber = /^\d/.test(q);
    const found = name.some((n) => (isNumber ? n === q || n.startsWith(q) : q.length >= 3 && (n.includes(q) || q.includes(n))));
    if (found) hit += 1;
  }
  return hit / query.length;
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
      const score = Math.max(fuzzy.get(p.sku) ?? 0, byTokens);
      return { sku: p.sku, nameSv: p.nameSv, score: Math.round(score * 100) / 100 };
    })
    .filter((c) => c.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
