import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogSe } from "./catalog-se";
import { isValidEan13 } from "./ean";

test("a correct check digit passes", () => {
  assert.equal(isValidEan13("7310000000010"), true);
  assert.equal(isValidEan13("4006381333931"), true); // a published real-world example
});

test("a check digit of 0 is handled (sum already a multiple of 10)", () => {
  assert.equal(isValidEan13("0000000000000"), true);
});

test("one wrong digit fails", () => {
  assert.equal(isValidEan13("7310000000011"), false);
  assert.equal(isValidEan13("8310000000010"), false);
});

test("swapping two neighbouring digits fails", () => {
  assert.equal(isValidEan13("4006381333913"), false);
});

test("anything but exactly 13 digits fails", () => {
  for (const code of ["", "731000000001", "73100000000100", "731000000001a", " 7310000000010", "7310000000010\n"]) {
    assert.equal(isValidEan13(code), false, JSON.stringify(code));
  }
});

test("every EAN in the catalog is valid and unique", () => {
  const eans = catalogSe.flatMap((p) => (p.ean ? [p.ean] : []));
  assert.ok(eans.length > 0);
  for (const ean of eans) assert.equal(isValidEan13(ean), true, ean);
  assert.equal(new Set(eans).size, eans.length);
});
