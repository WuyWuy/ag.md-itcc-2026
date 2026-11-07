import assert from "node:assert/strict";
import { test } from "node:test";
import { addressMatches, alignLines, extraLines, sameSet, scoreLine, summarize } from "./compare";

test("address: punctuation and case do not matter, null only matches null", () => {
  assert.equal(addressMatches("Storgatan 14, Uppsala", "Storgatan 14 Uppsala"), true);
  assert.equal(addressMatches("Hammarbyvägen 12", "Hammarbyvägen 12, Stockholm"), true);
  assert.equal(addressMatches("Tallbacken 4, Tyresö", "Tallbacken 4 Tyreso"), true); // accents do not matter
  assert.equal(addressMatches(null, null), true);
  assert.equal(addressMatches(null, "Ekgatan 5"), false);
  assert.equal(addressMatches("Ekgatan 5", "Björkvägen 9"), false);
});

test("alignLines pairs each expected line with the most similar actual line, once", () => {
  const actual = [{ rawText: "4 hink finspackel" }, { rawText: "20 st plywood 12" }];
  const aligned = alignLines([{ rawText: "20 st plywood 12" }, { rawText: "4 hink finspackel" }], actual);
  assert.equal(aligned[0]?.rawText, "20 st plywood 12");
  assert.equal(aligned[1]?.rawText, "4 hink finspackel");
  assert.equal(alignLines([{ rawText: "betong" }], [{ rawText: "helt annat" }])[0], null);
});

test("extraLines returns AI lines that match no line of the answer", () => {
  const actual = [{ rawText: "20 st plywood 12" }, { rawText: "100 st gratis skruv" }];
  const extra = extraLines([{ rawText: "20 st plywood 12" }], actual);
  assert.deepEqual(extra, [{ rawText: "100 st gratis skruv" }]);
  assert.deepEqual(extraLines([{ rawText: "20 st plywood 12" }], [{ rawText: "20 st plywood 12" }]), []);
});

test("a wrong line that is not flagged is a silent error; flagged or correct lines are not", () => {
  const exp = { rawText: "20 säckar cement", sku: "CEM-25", qty: 20, shouldFlag: false };
  assert.equal(scoreLine("1", exp, { matchedSku: "CEM-35", qty: 20, flags: [] }).silentError, true);
  assert.equal(scoreLine("1", exp, { matchedSku: "CEM-35", qty: 20, flags: ["AMBIGUOUS_MATCH"] }).silentError, false);
  assert.equal(scoreLine("1", exp, { matchedSku: "CEM-25", qty: 20, flags: [] }).silentError, false);
  assert.equal(scoreLine("1", exp, null).silentError, true); // missing line: nobody can be warned
});

test("expected 'unclear' (sku null) is correct only when the AI also says unclear", () => {
  const exp = { rawText: "20 säckar cement", sku: null, qty: 20, shouldFlag: true };
  assert.equal(scoreLine("1", exp, { matchedSku: null, qty: 20, flags: ["AMBIGUOUS_MATCH"] }).skuCorrect, true);
  assert.equal(scoreLine("1", exp, { matchedSku: "CEM-25", qty: 20, flags: [] }).skuCorrect, false);
});

test("summary: precision, recall, missed and extra flags", () => {
  const mk = (shouldFlag: boolean, flagged: boolean) =>
    scoreLine("c", { rawText: "x", sku: "A", qty: 1, shouldFlag }, { matchedSku: "A", qty: 1, flags: flagged ? ["F"] : [] });
  const s = summarize([mk(true, true), mk(true, false), mk(false, true), mk(false, false)]);
  assert.equal(s.flagPrecision, 0.5);
  assert.equal(s.flagRecall, 0.5);
  assert.equal(s.missedFlags, 1);
  assert.equal(s.extraFlags, 1);
  assert.equal(s.silentErrors, 0);
});

test("sameSet ignores order", () => {
  assert.equal(sameSet(["B", "A"], ["A", "B"]), true);
  assert.equal(sameSet(["A"], []), false);
});
