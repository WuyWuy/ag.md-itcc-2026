import { test } from "node:test";
import assert from "node:assert/strict";
import { checkQuantity, isValidIsoDate, normalizeUnit } from "./rules";

test("normalizeUnit: ways customers write a unit become the catalog unit", () => {
  assert.equal(normalizeUnit("sk"), "säck");
  assert.equal(normalizeUnit("Säckar"), "säck");
  assert.equal(normalizeUnit("pkt"), "förp");
  assert.equal(normalizeUnit("kart."), "låda");
  assert.equal(normalizeUnit(" rullar "), "rulle");
  assert.equal(normalizeUnit("m²"), "m2");
});

test("normalizeUnit: an unknown unit comes back lowercased, nothing comes back as null", () => {
  assert.equal(normalizeUnit("Bunt"), "bunt");
  assert.equal(normalizeUnit(null), null);
  assert.equal(normalizeUnit(""), null);
});

test("checkQuantity: a normal whole number passes, including both ends of the range", () => {
  assert.deepEqual(checkQuantity(1), { qty: 1, flags: [] });
  assert.deepEqual(checkQuantity(20), { qty: 20, flags: [] });
  assert.deepEqual(checkQuantity(500), { qty: 500, flags: [] });
});

test("checkQuantity: a missing quantity gets MISSING_QTY, a fraction NON_INTEGER_QTY, zero or negative QTY_OUT_OF_RANGE", () => {
  assert.deepEqual(checkQuantity(null), { qty: null, flags: ["MISSING_QTY"] });
  assert.deepEqual(checkQuantity(2.5), { qty: null, flags: ["NON_INTEGER_QTY"] });
  for (const q of [0, -3]) {
    assert.deepEqual(checkQuantity(q), { qty: null, flags: ["QTY_OUT_OF_RANGE"] }, String(q));
  }
});

test("checkQuantity: a very large quantity is kept for the reviewer to see, and flagged", () => {
  assert.deepEqual(checkQuantity(501), { qty: 501, flags: ["QTY_OUT_OF_RANGE"] });
});

test("isValidIsoDate: only real dates in YYYY-MM-DD pass", () => {
  assert.equal(isValidIsoDate("2026-11-10"), true);
  assert.equal(isValidIsoDate("2028-02-29"), true); // leap year
  for (const d of [null, "", "2026-13-01", "2026-02-30", "2027-02-29", "10/11/2026", "2026-11-1", "fredag"]) {
    assert.equal(isValidIsoDate(d), false, String(d));
  }
});
