import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogSe, type Product } from "@agmd/shared";
import { coversFullName, matchCandidates } from "./matching";

const catalog: Product[] = catalogSe.map((p) => ({ id: p.sku, ...p }));
const top = (text: string) => matchCandidates(text, catalog)[0]?.sku;

test("empty text or an empty catalog gives no candidates", () => {
  assert.deepEqual(matchCandidates("   ", catalog), []);
  assert.deepEqual(matchCandidates("cement", []), []);
});

test("the whole product name ranks that product first", () => {
  assert.equal(top("Cement 25 kg"), "CEM-25");
  assert.equal(top("Fogskum 750 ml"), "FOG-PU-750");
});

test("a misspelling is still found", () => {
  const skus = matchCandidates("cemnet", catalog).map((c) => c.sku);
  assert.ok(skus.includes("CEM-25"), skus.join(", "));
});

test("a word from nowhere finds nothing", () => {
  assert.deepEqual(matchCandidates("qqqzzz", catalog), []);
});

test("at most `limit` candidates, best first, scores between 0 and 1", () => {
  const list = matchCandidates("skruv", catalog);
  assert.equal(list.length, 5);
  assert.equal(matchCandidates("skruv", catalog, 2).length, 2);
  for (let i = 0; i < list.length; i++) {
    assert.ok(list[i]!.score >= 0 && list[i]!.score <= 1, String(list[i]!.score));
    if (i > 0) assert.ok(list[i - 1]!.score >= list[i]!.score);
  }
});

test("a size the customer wrote must be in the product", () => {
  const made: Product[] = [
    { id: "a", sku: "SKR-55", ean: null, nameSv: "Skruv 4,2x55", unit: "förp", barcoded: true, aliases: [] },
    { id: "b", sku: "SKR-75", ean: null, nameSv: "Skruv 4,2x75", unit: "förp", barcoded: true, aliases: [] },
  ];
  assert.equal(matchCandidates("skruv 4,2x55", made)[0]?.sku, "SKR-55");
});

test("aliases are searched: a word customers write finds the product", () => {
  const made: Product[] = [{ id: "a", sku: "GIP-13", ean: null, nameSv: "Skiva 13 mm", unit: "st", barcoded: true, aliases: ["gips"] }];
  assert.equal(matchCandidates("gips", made)[0]?.sku, "GIP-13");
});

test("coversFullName: every word and size of the name must be in the line", () => {
  assert.equal(coversFullName("Cement 25 kg", "Cement 25 kg"), true);
  assert.equal(coversFullName("20 säckar cement 25 kg", "Cement 25 kg"), true);
  assert.equal(coversFullName("Cement 25 kg", "Vit cement 25 kg"), false); // an extra word the customer did not write
  assert.equal(coversFullName("cement", "Cement 25 kg"), false); // the size is missing
  assert.equal(coversFullName("anything", ""), false);
});
