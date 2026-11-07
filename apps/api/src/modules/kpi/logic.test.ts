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

test("an event with a broken payload is skipped, and the good ones still count", () => {
  const good = edit("a", 1, cement, { ...cement, qty: 25 });
  const broken: unknown[] = [
    null,
    undefined,
    "text",
    42,
    [],
    {},
    { lineNo: 2 },
    { lineNo: 2, before: cement },
    { lineNo: 2, after: cement },
    { lineNo: 2, before: null, after: cement },
    { lineNo: 2, before: cement, after: "text" },
    { lineNo: "2", before: cement, after: { ...cement, qty: 25 } },
  ];
  for (const payload of broken) {
    assert.equal(countCorrectedLines([{ orderId: "b", payload }, good]), 1, JSON.stringify(payload));
  }
});

test("a broken later edit does not change what the good edits of that line say", () => {
  const events = [edit("a", 1, cement, { ...cement, qty: 25 }), { orderId: "a", payload: { lineNo: 1, before: { ...cement, qty: 25 }, after: null } }];
  assert.equal(countCorrectedLines(events), 1);
});

test("no edits, no corrections", () => {
  assert.equal(countCorrectedLines([]), 0);
});
