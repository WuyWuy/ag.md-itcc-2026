import { test } from "node:test";
import assert from "node:assert/strict";
import { countCorrectedLines } from "./logic";

const cement = { sku: "CEM-25", qty: 20, unit: "säck" };
const edit = (orderId: string, lineNo: number, before: object, after: object) => ({
  orderId,
  payload: { lineNo, before, after },
});

test("a changed product, quantity or unit counts as one corrected line", () => {
  assert.equal(countCorrectedLines([edit("a", 1, cement, { ...cement, sku: "CEM-SNABB-25" })]), 1);
  assert.equal(countCorrectedLines([edit("a", 1, cement, { ...cement, qty: 25 })]), 1);
  assert.equal(countCorrectedLines([edit("a", 1, cement, { ...cement, unit: "st" })]), 1);
});

test("filling in a quantity the AI could not read counts", () => {
  assert.equal(countCorrectedLines([edit("a", 1, { ...cement, qty: null }, cement)]), 1);
});

test("confirming a line without changing it does not count", () => {
  assert.equal(countCorrectedLines([edit("a", 1, cement, cement)]), 0);
});

test("several edits of one line count once", () => {
  const events = [edit("a", 1, cement, { ...cement, qty: 25 }), edit("a", 1, { ...cement, qty: 25 }, { ...cement, qty: 30 })];
  assert.equal(countCorrectedLines(events), 1);
});

test("a line edited and changed back does not count", () => {
  const events = [edit("a", 1, cement, { ...cement, qty: 25 }), edit("a", 1, { ...cement, qty: 25 }, cement)];
  assert.equal(countCorrectedLines(events), 0);
});

test("the same line number on another order is another line", () => {
  const changed = { ...cement, qty: 25 };
  assert.equal(countCorrectedLines([edit("a", 1, cement, changed), edit("b", 1, cement, changed), edit("a", 2, cement, changed)]), 3);
});

test("no edits, no corrections", () => {
  assert.equal(countCorrectedLines([]), 0);
});
