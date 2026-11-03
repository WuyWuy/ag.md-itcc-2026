// Debug: show top-5 fuzzy candidates per line text against the SE catalog (no model calls).
import { catalogSe, type Product } from "@agmd/shared";
import { matchCandidates } from "../matching";
const catalog: Product[] = catalogSe.map((c) => ({ id: c.sku, ...c }));
const lines = process.argv.slice(2);
for (const q of lines) {
  console.log(`\n"${q}"`);
  for (const c of matchCandidates(q, catalog)) console.log(`   ${c.score.toFixed(2)}  ${c.sku.padEnd(24)} ${c.nameSv}`);
}
