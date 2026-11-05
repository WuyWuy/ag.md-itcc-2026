// Endpoint 4: webshop, EDI and manual orders, which skip the AI. The fake model counts calls, so "skips" is measured.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { Order } from "@agmd/shared";
import { anna, assertError, assertOk, cement, eanOf, foam, get, modelCalls, newDraft, post, scan, setModel, structured, timelineTypes, withConfig } from "./helpers";

beforeEach(() => setModel("down")); // a model that is down and counts calls: nothing below may need it

const send = (over: Record<string, unknown> = {}) => post("/api/intake/structured", structured(over));

for (const [channel, system] of [["WEBSHOP", "Webshop"], ["EDI", "EDI"], ["MANUAL", "Manual"]]) {
  test(`${channel}: saved as DRAFT without calling the model, while the model is down`, async () => {
    const order = assertOk(await send({ channel }), 201);
    assert.doesNotThrow(() => Order.parse(order));
    assert.deepEqual(await modelCalls(), []);
    assert.equal(order.channel, channel);
    assert.equal(order.status, "DRAFT");
    assert.equal(order.ai, null);
    assert.deepEqual(order.source, { kind: "structured", system });
    assert.deepEqual(await timelineTypes(order.id), ["ORDER_CREATED"]);
  });
}

test("lines are stored as sent, and rawText defaults to the quantity and SKU", async () => {
  const order = await newDraft({ lines: [{ ...cement, rawText: "Cement x 2" }, foam] });
  assert.deepEqual(order.lines.map((l: { lineNo: number; product: { sku: string }; qty: number; unit: string; rawText: string }) => [l.lineNo, l.product.sku, l.qty, l.unit, l.rawText]), [
    [1, "CEM-25", 2, "säck", "Cement x 2"],
    [2, "FOG-PU-750", 1, "burk", "1 x FOG-PU-750"],
  ]);
  assert.deepEqual(order.flags, []);
  assert.deepEqual(order.lines[0].flags, []);
});

test("delivery fields are stored, and a time window is optional", async () => {
  const order = await newDraft({ deliveryTimeFrom: "07:00", deliveryTimeTo: "09:00" });
  assert.equal(order.deliveryDate, "2099-01-15");
  assert.equal(order.deliveryAddress, "Storgatan 1, Stockholm");
  assert.equal(order.deliveryTimeFrom, "07:00");
  assert.equal(order.deliveryTimeTo, "09:00");
  assert.equal((await newDraft()).deliveryTimeFrom, null);
});

test("a missing delivery date or address is flagged, not refused", async () => {
  const order = await newDraft({ deliveryDate: null, deliveryAddress: null });
  assert.deepEqual(order.flags, ["MISSING_DELIVERY_DATE", "MISSING_DELIVERY_ADDRESS"]);
});

test("skipping the AI does not skip the rules: an unknown SKU is flagged and cannot be approved", async () => {
  const order = await newDraft({ lines: [{ sku: "DOES-NOT-EXIST", qty: 1 }] });
  assert.equal(order.status, "DRAFT");
  assert.equal(order.lines[0].product, null);
  assert.ok(order.lines[0].flags.includes("UNKNOWN_SKU"));
  assertError(await post(`/api/orders/${order.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
});

test("a very large quantity is flagged for review", async () => {
  const order = await newDraft({ lines: [{ sku: "CEM-25", qty: 501 }] });
  assert.ok(order.lines[0].flags.includes("QTY_OUT_OF_RANGE"));
});

test("still accepted when the AI is switched off for the country", async () => {
  await withConfig("SE", { aiEnabled: false }, async () => {
    for (const channel of ["WEBSHOP", "MANUAL"]) {
      assert.equal(assertOk(await send({ channel }), 201).status, "DRAFT");
    }
    assertError(await post("/api/intake/text", { country: "SE", depot: "Stockholm Nord", text: "20 cement", actor: anna }), 503, "AI_UNAVAILABLE");
  });
});

test("a country without review: a complete order is approved straight away and can be scanned", async () => {
  const order = assertOk(await send({ country: "NO", channel: "MANUAL", lines: [cement] }), 201);
  assert.equal(order.status, "APPROVED");
  assert.deepEqual(await timelineTypes(order.id), ["ORDER_CREATED", "ORDER_APPROVED"]);
  assert.equal(assertOk(await scan(order.id, eanOf("CEM-25"))).result, "OK");
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "PICKING");
});

test("a country without review: an order that cannot be picked stays DRAFT and flagged", async () => {
  const order = assertOk(await send({ country: "NO", lines: [{ sku: "DOES-NOT-EXIST", qty: 1 }] }), 201);
  assert.equal(order.status, "DRAFT");
  assert.ok(order.lines[0].flags.includes("UNKNOWN_SKU"));
});

test("a typed order in Sweden can be approved and is exported like any other", async () => {
  const draft = await newDraft({ channel: "MANUAL" });
  const { order, export: erp } = assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
  assert.equal(order.status, "APPROVED");
  assert.equal(erp.error, null);
  assert.equal(erp.connector, "ERP_SE_FILE");
});

test("bad requests answer 400", async () => {
  const bad: [string, Record<string, unknown>][] = [
    ["an AI channel", { channel: "TEXT" }],
    ["no lines", { lines: [] }],
    ["quantity 0", { lines: [{ sku: "CEM-25", qty: 0 }] }],
    ["a fractional quantity", { lines: [{ sku: "CEM-25", qty: 1.5 }] }],
    ["an empty SKU", { lines: [{ sku: "", qty: 1 }] }],
    ["a bad date", { deliveryDate: "15/01/2099" }],
    ["a window that ends before it starts", { deliveryTimeFrom: "09:00", deliveryTimeTo: "07:00" }],
    ["a bad time", { deliveryTimeFrom: "25:00" }],
    ["an unknown country", { country: "FI", depot: "Helsinki" }],
    ["no depot", { depot: "" }],
    ["an unknown role", { actor: { name: "Anna", role: "BOSS" } }],
  ];
  for (const [what, over] of bad) {
    const res = await send(over);
    assert.equal(res.status, 400, what);
    assertError(res, 400, "VALIDATION_ERROR");
  }
  assert.deepEqual(await modelCalls(), []);
});
