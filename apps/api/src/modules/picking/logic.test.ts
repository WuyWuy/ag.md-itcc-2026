import { test } from "node:test";
import assert from "node:assert/strict";
import { DUPLICATE_SCAN_WINDOW_MS } from "@agmd/shared";
import { classifyScan, missingLines, progress, scanMessage, type PickLine } from "./logic";

const CEMENT = "7310000000017";
const SCREWS = "7310000000024";
const line = (o: Partial<PickLine> & { id: string }): PickLine => ({
  lineNo: 1,
  ean: CEMENT,
  barcoded: true,
  qty: 20,
  pickedQty: 0,
  ...o,
});
const now = new Date("2026-11-04T10:42:00Z");
const ago = (ms: number) => new Date(now.getTime() - ms);

test("scan of an ordered item counts (OK)", () => {
  const d = classifyScan([line({ id: "a", pickedQty: 17 })], CEMENT, null, now);
  assert.equal(d.result, "OK");
  assert.equal(d.line?.id, "a");
});

test("EAN not in the order is WRONG_ITEM, even right after the same wrong scan", () => {
  assert.equal(classifyScan([line({ id: "a" })], SCREWS, null, now).result, "WRONG_ITEM");
  assert.equal(classifyScan([line({ id: "a" })], SCREWS, ago(100), now).result, "WRONG_ITEM");
});

test("same EAN inside the duplicate window is DUPLICATE; after it, the next unit (D-005)", () => {
  const lines = [line({ id: "a", pickedQty: 5 })];
  assert.equal(classifyScan(lines, CEMENT, ago(DUPLICATE_SCAN_WINDOW_MS - 1), now).result, "DUPLICATE");
  assert.equal(classifyScan(lines, CEMENT, ago(DUPLICATE_SCAN_WINDOW_MS), now).result, "OK");
});

test("full line gives OVER", () => {
  assert.equal(classifyScan([line({ id: "a", pickedQty: 20 })], CEMENT, ago(10_000), now).result, "OVER");
});

test("two lines with the same product: fills the first short one", () => {
  const lines = [line({ id: "a", lineNo: 1, qty: 2, pickedQty: 2 }), line({ id: "b", lineNo: 2, qty: 3, pickedQty: 1 })];
  const d = classifyScan(lines, CEMENT, null, now);
  assert.equal(d.result, "OK");
  assert.equal(d.line?.id, "b");
});

test("items without barcode are not counted and do not block closing", () => {
  const lines = [line({ id: "a", qty: 20, pickedQty: 18 }), line({ id: "t", lineNo: 2, ean: null, barcoded: false, qty: 10 })];
  assert.equal(classifyScan(lines, CEMENT, null, now).line?.id, "a");
  assert.deepEqual(missingLines(lines), [{ lineId: "a", lineNo: 1, picked: 18, ordered: 20 }]);
  assert.deepEqual(progress(lines), { picked: 18, ordered: 20 });
});

test("complete order has nothing missing", () => {
  assert.deepEqual(missingLines([line({ id: "a", pickedQty: 20 })]), []);
});

test("messages for the Pick screen", () => {
  assert.equal(scanMessage("OK", "Cement 25 kg", CEMENT, 18, 20), "Cement 25 kg: 18/20");
  assert.match(scanMessage("WRONG_ITEM", null, SCREWS, 0, 0), /not in this order/);
  assert.match(scanMessage("OVER", "Cement 25 kg", CEMENT, 20, 20), /Too many/);
});
