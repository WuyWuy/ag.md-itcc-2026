import { test } from "node:test";
import assert from "node:assert/strict";
import { Order, OrderSummary } from "@agmd/shared";
import { toOrder, toOrderLine, toOrderSummary, type OrderRow } from "./mapper";

const at = new Date("2026-11-03T06:42:00.000Z");
const product = { id: "p1", sku: "CEM-25", ean: "7310000000010", nameSv: "Cement 25 kg", unit: "säck", barcoded: true, aliases: ["cement"] };
type LineRow = OrderRow["lines"][number];

const line = (o: Partial<LineRow> = {}): LineRow => ({
  id: "l1",
  orderId: "o1",
  lineNo: 1,
  rawText: "20 säckar cement",
  productId: "p1",
  product,
  qty: 20,
  unit: "säck",
  flags: [],
  aiValue: null,
  humanValue: null,
  pickedQty: 0,
  ...o,
});

const row = (o: Partial<OrderRow> = {}): OrderRow => ({
  id: "o1",
  country: "SE",
  depot: "Stockholm Nord",
  channel: "WEBSHOP",
  status: "DRAFT",
  customerRef: "Erik",
  deliveryDate: new Date("2026-11-10T00:00:00.000Z"),
  deliveryTimeFrom: "07:00",
  deliveryTimeTo: null,
  deliveryAddress: "Storgatan 1",
  sourceFile: null,
  source: null,
  rejectReason: null,
  flags: [],
  createdAt: at,
  updatedAt: at,
  lines: [line()],
  aiRuns: [],
  ...o,
});

test("toOrder and toOrderSummary produce what the shared contract accepts", () => {
  assert.doesNotThrow(() => Order.parse(toOrder(row())));
  assert.doesNotThrow(() => OrderSummary.parse(toOrderSummary(row())));
});

test("dates become ISO strings; a delivery date keeps only its day", () => {
  const o = toOrder(row());
  assert.equal(o.deliveryDate, "2026-11-10");
  assert.equal(o.createdAt, "2026-11-03T06:42:00.000Z");
  assert.equal(toOrder(row({ deliveryDate: null })).deliveryDate, null);
});

test("a line needs review exactly when it has flags", () => {
  assert.equal(toOrderLine(line()).needsReview, false);
  assert.equal(toOrderLine(line({ flags: ["NO_MATCH"] })).needsReview, true);
});

test("a line without a product maps to product null", () => {
  assert.equal(toOrderLine(line({ productId: null, product: null })).product, null);
});

test("the summary counts lines and lines that need review", () => {
  const s = toOrderSummary(row({ lines: [line(), line({ id: "l2", lineNo: 2, flags: ["ILLEGIBLE"] })] }));
  assert.equal(s.lineCount, 2);
  assert.equal(s.needsReviewCount, 1);
});

test("a stored source message is used as it is", () => {
  const source = { kind: "sms", from: "Erik", sentAt: at.toISOString(), body: "Hej" };
  assert.deepEqual(toOrder(row({ source, channel: "TEXT" })).source, source);
});

test("older rows without a source get one rebuilt from the channel", () => {
  assert.deepEqual(toOrder(row()).source, { kind: "structured", system: "Webshop" });
  assert.deepEqual(toOrder(row({ channel: "EDI" })).source, { kind: "structured", system: "EDI" });
  assert.deepEqual(toOrder(row({ channel: "MANUAL" })).source, { kind: "structured", system: "Manual" });
  assert.deepEqual(toOrder(row({ channel: "IMAGE", sourceFile: "/files/intake/a.jpg" })).source, {
    kind: "photo",
    from: "Erik",
    sentAt: at.toISOString(),
    url: "/files/intake/a.jpg",
    fileName: "a.jpg",
  });
  assert.deepEqual(toOrder(row({ channel: "TEXT", customerRef: null })).source, {
    kind: "sms",
    from: "Unknown",
    sentAt: at.toISOString(),
    body: "20 säckar cement",
  });
});

test("ai is null without an AI run, and the latest run otherwise", () => {
  assert.equal(toOrder(row()).ai, null);
  const run = {
    id: "r1",
    orderId: "o1",
    promptVersion: "v1",
    model: "m",
    inputHash: "h",
    latencyMs: 1200,
    valid: true,
    replayed: true,
    error: null,
    createdAt: at,
  };
  assert.deepEqual(toOrder(row({ aiRuns: [run] })).ai, { promptVersion: "v1", model: "m", latencyMs: 1200, inputHash: "h", replayed: true });
});
