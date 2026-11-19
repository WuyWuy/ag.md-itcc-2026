// Endpoints 10-12: CP2 picking.
import { test } from "node:test";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { DUPLICATE_SCAN_WINDOW_MS, ScanResponse, catalogSe } from "@agmd/shared";
import { allCheckpointsOn, assertError, assertOk, eanOf, get, johan, newApproved, newDraft, post, scan, timelineTypes, withConfig } from "./helpers";

// Sweden runs only CP1 in the Round 3 pilot. These tests pick and load Swedish orders.
allCheckpointsOn("SE");

const CEMENT = eanOf("CEM-25");
const FOAM = eanOf("FOG-PU-750");
const OTHER = eanOf("TEJ-VAV-50");
const close = (id: string, body: object = {}) => post(`/api/orders/${id}/picking/close`, { actor: johan, ...body });
const afterWindow = () => sleep(DUPLICATE_SCAN_WINDOW_MS + 100);

test("start: APPROVED becomes PICKING, once", async () => {
  const order = await newApproved();
  const url = `/api/orders/${order.id}/picking/start`;
  assert.equal(assertOk(await post(url, { actor: johan })).status, "PICKING");
  assertError(await post(url, { actor: johan }), 409, "INVALID_TRANSITION");
  const events = assertOk(await get(`/api/orders/${order.id}/timeline`));
  assert.equal(events.at(-1).type, "PICKING_STARTED");
  assert.equal(events.at(-1).payload.auto, false);
});

test("start: errors", async () => {
  const draft = await newDraft();
  assertError(await post(`/api/orders/${draft.id}/picking/start`, { actor: johan }), 409, "INVALID_TRANSITION");
  assertError(await post("/api/orders/nope/picking/start", { actor: johan }), 404, "NOT_FOUND");
  assertError(await post(`/api/orders/${draft.id}/picking/start`, {}), 400, "VALIDATION_ERROR");
  const denmark = await newApproved({ country: "DK" });
  assertError(await post(`/api/orders/${denmark.id}/picking/start`, { actor: johan }), 409, "CHECKPOINT_DISABLED");
});

test("scan: the first scan starts picking by itself and counts one unit", async () => {
  const order = await newApproved();
  const res = assertOk(await scan(order.id, CEMENT));
  assert.doesNotThrow(() => ScanResponse.parse(res));
  assert.equal(res.result, "OK");
  assert.equal(res.line.pickedQty, 1);
  assert.deepEqual(res.progress, { picked: 1, ordered: 3 });
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "PICKING");
  const events = assertOk(await get(`/api/orders/${order.id}/timeline`));
  const started = events.find((e: { type: string }) => e.type === "PICKING_STARTED");
  assert.equal(started.payload.auto, true);
  assert.equal(events.at(-1).type, "ITEM_SCANNED");
  assert.equal(events.at(-1).payload.result, "OK");
});

test("scan: an item not in the order is WRONG_ITEM and counts nothing", async () => {
  const order = await newApproved();
  const res = assertOk(await scan(order.id, OTHER));
  assert.equal(res.result, "WRONG_ITEM");
  assert.equal(res.line, null);
  assert.equal(res.progress.picked, 0);
});

test("scan: the same code at once is DUPLICATE; after the window it is the next unit; past the order it is OVER", async () => {
  const order = await newApproved({ lines: [{ sku: "CEM-25", qty: 2 }] });
  assert.equal(assertOk(await scan(order.id, CEMENT)).result, "OK");
  const duplicate = assertOk(await scan(order.id, CEMENT));
  assert.equal(duplicate.result, "DUPLICATE");
  assert.equal(duplicate.line.pickedQty, 1);
  await afterWindow();
  assert.equal(assertOk(await scan(order.id, CEMENT)).line.pickedQty, 2);
  await afterWindow();
  const over = assertOk(await scan(order.id, CEMENT));
  assert.equal(over.result, "OVER");
  assert.equal(over.line.pickedQty, 2);
});

test("scan: errors", async () => {
  const order = await newApproved();
  assertError(await scan(order.id, "abc"), 400, "VALIDATION_ERROR");
  assertError(await scan(order.id, "123"), 400, "VALIDATION_ERROR");
  assertError(await scan("nope", CEMENT), 404, "NOT_FOUND");
  const draft = await newDraft();
  assertError(await scan(draft.id, CEMENT), 409, "INVALID_TRANSITION");
  const denmark = await newApproved({ country: "DK" });
  assertError(await scan(denmark.id, CEMENT), 409, "CHECKPOINT_DISABLED");
});

test("close: a complete order becomes PICKED, and can no longer be scanned or closed", async () => {
  const order = await newApproved({ lines: [{ sku: "CEM-25", qty: 1 }] });
  await scan(order.id, CEMENT);
  const closed = assertOk(await close(order.id));
  assert.equal(closed.status, "PICKED");
  const events = assertOk(await get(`/api/orders/${order.id}/timeline`));
  assert.equal(events.at(-1).type, "PICKING_CLOSED");
  assert.equal(events.at(-1).payload.overridden, false);
  assertError(await close(order.id), 409, "INVALID_TRANSITION");
  assertError(await scan(order.id, CEMENT), 409, "INVALID_TRANSITION");
});

test("close: a short order is refused, says what is missing, and the attempt is kept", async () => {
  const order = await newApproved();
  await scan(order.id, CEMENT);
  const res = await close(order.id);
  assertError(res, 409, "INCOMPLETE_ORDER");
  assert.deepEqual(
    res.body.error.details.missing.map((m: { lineNo: number; picked: number; ordered: number }) => [m.lineNo, m.picked, m.ordered]),
    [[1, 1, 2], [2, 0, 1]],
  );
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "PICKING");
  assert.equal((await timelineTypes(order.id)).at(-1), "CLOSE_BLOCKED");
});

test("close: a written reason closes a short order, and the reason is on the timeline", async () => {
  const order = await newApproved();
  await scan(order.id, FOAM);
  const closed = assertOk(await close(order.id, { override: { reason: "2 bags out of stock" } }));
  assert.equal(closed.status, "PICKED");
  const events = assertOk(await get(`/api/orders/${order.id}/timeline`));
  const override = events.find((e: { type: string }) => e.type === "OVERRIDE");
  assert.equal(override.payload.reason, "2 bags out of stock");
  assert.equal(override.actor, "Johan");
  assert.equal(events.at(-1).payload.overridden, true);
});

test("close: a blank or too short reason does not count", async () => {
  const order = await newApproved();
  await scan(order.id, CEMENT);
  assertError(await close(order.id, { override: { reason: "      " } }), 400, "VALIDATION_ERROR");
  assertError(await close(order.id, { override: { reason: "no" } }), 400, "VALIDATION_ERROR");
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "PICKING");
});

test("close: a reason sent when nothing is missing is ignored", async () => {
  const order = await newApproved({ lines: [{ sku: "CEM-25", qty: 1 }] });
  await scan(order.id, CEMENT);
  assertOk(await close(order.id, { override: { reason: "Nothing to excuse" } }));
  assert.ok(!(await timelineTypes(order.id)).includes("OVERRIDE"));
});

test("close: an item without a barcode is not counted and never blocks closing", async () => {
  const unscannable = catalogSe.find((p) => !p.barcoded);
  assert.ok(unscannable, "the catalog needs an item without a barcode");
  const order = await newApproved({ lines: [{ sku: "CEM-25", qty: 1 }, { sku: unscannable.sku, qty: 3 }] });
  const res = assertOk(await scan(order.id, CEMENT));
  assert.deepEqual(res.progress, { picked: 1, ordered: 1 });
  assert.equal(assertOk(await close(order.id)).status, "PICKED");
});

test("close: errors", async () => {
  assertError(await close("nope"), 404, "NOT_FOUND");
  const approved = await newApproved();
  assertError(await close(approved.id), 409, "INVALID_TRANSITION");
  assertError(await post(`/api/orders/${approved.id}/picking/close`, {}), 400, "VALIDATION_ERROR");
});

test("an order already PICKING when its country switches CP2 off can no longer be scanned or closed", async () => {
  // The Round 3 pilot switched CP2 off in Sweden while seed order ord_1038 was PICKING there (D-031).
  const order = await newApproved({ lines: [{ sku: "CEM-25", qty: 2 }] });
  assertOk(await scan(order.id, CEMENT));
  const before = await timelineTypes(order.id);
  await withConfig("SE", { enabledCheckpoints: ["CP1"] }, async () => {
    assertError(await scan(order.id, CEMENT), 409, "CHECKPOINT_DISABLED");
    assertError(await close(order.id), 409, "CHECKPOINT_DISABLED");
    assertError(await close(order.id, { override: { reason: "Phase 2 is not running" } }), 409, "CHECKPOINT_DISABLED");
  });
  const after = assertOk(await get(`/api/orders/${order.id}`));
  assert.equal(after.status, "PICKING");
  assert.equal(after.lines[0].pickedQty, 1);
  assert.deepEqual(await timelineTypes(order.id), before);
});
