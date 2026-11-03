import { test } from "node:test";
import assert from "node:assert/strict";
import { checkLine, checkOrder, mergeFlags, normalizeUnit, QTY_RANGE } from "./service";

const cement = { unit: "säck" };

test("normalizeUnit maps what customers write to catalog units", () => {
  assert.equal(normalizeUnit("Säckar"), "säck");
  assert.equal(normalizeUnit("pkt."), "förp");
  assert.equal(normalizeUnit("st"), "st");
  assert.equal(normalizeUnit("lådor"), "lådor"); // unknown stays as written
});

test("a clean line has no flags", () => {
  assert.deepEqual(checkLine({ product: cement, skuGivenButUnknown: false, qty: 20, unit: "säckar" }), []);
});

test("unknown SKU", () => {
  assert.deepEqual(checkLine({ product: null, skuGivenButUnknown: true, qty: 5, unit: null }), ["UNKNOWN_SKU"]);
});

test("unit mismatch: cement ordered per pallet", () => {
  assert.deepEqual(checkLine({ product: cement, skuGivenButUnknown: false, qty: 2, unit: "pall" }), ["UNIT_MISMATCH"]);
});

test("missing unit is not a mismatch (catalog unit is used)", () => {
  assert.deepEqual(checkLine({ product: cement, skuGivenButUnknown: false, qty: 2, unit: null }), []);
});

test("qty outside range or missing", () => {
  const base = { product: cement, skuGivenButUnknown: false, unit: "säck" };
  assert.deepEqual(checkLine({ ...base, qty: QTY_RANGE.max + 1 }), ["QTY_OUT_OF_RANGE"]);
  assert.deepEqual(checkLine({ ...base, qty: 0 }), ["QTY_OUT_OF_RANGE"]);
  assert.deepEqual(checkLine({ ...base, qty: null }), ["QTY_OUT_OF_RANGE"]);
  assert.deepEqual(checkLine({ ...base, qty: QTY_RANGE.max }), []);
});

test("order needs date and address", () => {
  assert.deepEqual(checkOrder({ deliveryDate: null, deliveryAddress: "  " }), [
    "MISSING_DELIVERY_DATE",
    "MISSING_DELIVERY_ADDRESS",
  ]);
  assert.deepEqual(checkOrder({ deliveryDate: "2026-11-12", deliveryAddress: "Byggvägen 1, Solna" }), []);
});

test("mergeFlags removes duplicates and keeps order", () => {
  assert.deepEqual(mergeFlags(["AMBIGUOUS_MATCH", "UNIT_MISMATCH"], ["UNIT_MISMATCH", "UNKNOWN_SKU"]), [
    "AMBIGUOUS_MATCH",
    "UNIT_MISMATCH",
    "UNKNOWN_SKU",
  ]);
});
