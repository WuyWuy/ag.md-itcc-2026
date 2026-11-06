import assert from "node:assert/strict";
import { test } from "node:test";
import { catalogSe } from "@agmd/shared";
import { isApproximateQty, scanCodes } from "./matching";
import { normalizeUnit } from "./rules";

const catalog = catalogSe.map((c) => ({ id: c.sku, ...c }));

test("unit aliases: Swedish and Danish", () => {
  {
    assert.equal(normalizeUnit("burkar"), "burk");
    assert.equal(normalizeUnit("sække"), "säck");
    assert.equal(normalizeUnit("stk."), "st");
    assert.equal(normalizeUnit("pakker"), "förp");
  }
});

test("approximate quantity: ca / cirka / ranges", () => {
  {
    assert.equal(isApproximateQty("ca 20 st regel 45x70"), true);
    assert.equal(isApproximateQty("10-15 st regel"), true);
    assert.equal(isApproximateQty("20 st regel 45x70"), false);
    assert.equal(isApproximateQty("Cement 25 kg 10-15 säckar"), true);
    assert.equal(isApproximateQty("isolering 10-15 m2"), true);
    assert.equal(isApproximateQty("omkring 20 st regel"), true);
    assert.equal(isApproximateQty("nogle plader OSB"), true);
    assert.equal(isApproximateQty("mellan 10 och 15 st regel"), true);
    assert.equal(isApproximateQty("3 säckar sand 0-8"), false); // a size, not a range
    assert.equal(isApproximateQty("SKR-99-120 Specialskruv 5"), false);
  }
});

test("scanCodes: EAN found, unknown EAN/SKU reported", () => {
  {
    assert.equal(scanCodes("7310000000430 | Mineralull 95", catalog).found[0]?.sku, "ISO-95");
    const other = scanCodes("7310000000348 | OSB 18", catalog).found[0]?.sku;
    assert.ok(other && other !== "OSB-18"); // the EAN belongs to a different product
    assert.deepEqual(scanCodes("SKR-99-120 Specialskruv", catalog).unknown, ["SKR-99-120"]);
    assert.deepEqual(scanCodes("10 st OSB-skiva 12x1200x2400 mm", catalog).unknown, []); // hyphenated word, no digit
    assert.deepEqual(scanCodes("6 stk. OSB-plader 18 mm", catalog).unknown, []);
  }
});
