// Endpoints 5-9, 14 and 19: lists, review edits, approve, reject, timeline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ApproveResponse, AuditEvent, Order, OrderLine, OrderSummary } from "@agmd/shared";
import { API, anna, assertError, assertOk, get, newApproved, newDraft, patch, post, timelineTypes } from "./helpers";

test("GET /api/orders: summaries, newest first, filtered by country and status", async () => {
  const se = await newDraft();
  const dk = await newDraft({ country: "DK" });
  const all = assertOk(await get("/api/orders"));
  for (const o of all) assert.doesNotThrow(() => OrderSummary.parse(o));
  assert.ok(all.findIndex((o: { id: string }) => o.id === dk.id) < all.findIndex((o: { id: string }) => o.id === se.id));
  const row = all.find((o: { id: string }) => o.id === se.id);
  assert.equal(row.lineCount, 2);
  assert.equal(row.needsReviewCount, 0);

  const ids = (list: { id: string }[]) => list.map((o) => o.id);
  const seOnly = assertOk(await get("/api/orders?country=SE"));
  assert.ok(ids(seOnly).includes(se.id) && !ids(seOnly).includes(dk.id));
  const rejected = assertOk(await get("/api/orders?country=SE&status=REJECTED"));
  assert.ok(!ids(rejected).includes(se.id));
});

test("GET /api/orders: an unknown filter value answers 400", async () => {
  assertError(await get("/api/orders?country=FI"), 400, "VALIDATION_ERROR");
  assertError(await get("/api/orders?status=DONE"), 400, "VALIDATION_ERROR");
});

test("GET /api/orders/:id: the full order, or 404", async () => {
  const draft = await newDraft();
  const order = assertOk(await get(`/api/orders/${draft.id}`));
  assert.doesNotThrow(() => Order.parse(order));
  assert.equal(order.id, draft.id);
  assertError(await get("/api/orders/nope"), 404, "NOT_FOUND");
});

test("PATCH /api/orders/:id: filling in the date and address clears their flags, and null brings them back", async () => {
  const draft = await newDraft({ deliveryDate: null, deliveryAddress: null });
  const url = `/api/orders/${draft.id}`;
  let order = assertOk(await patch(url, { deliveryDate: "2099-02-01", actor: anna }));
  assert.equal(order.deliveryDate, "2099-02-01");
  assert.deepEqual(order.flags, ["MISSING_DELIVERY_ADDRESS"]);
  order = assertOk(await patch(url, { deliveryAddress: "Kungsgatan 2", customerRef: "Erik", actor: anna }));
  assert.equal(order.customerRef, "Erik");
  assert.deepEqual(order.flags, []);
  order = assertOk(await patch(url, { deliveryDate: null, actor: anna }));
  assert.deepEqual(order.flags, ["MISSING_DELIVERY_DATE"]);
  assert.deepEqual(await timelineTypes(draft.id), ["ORDER_CREATED", "ORDER_EDITED", "ORDER_EDITED", "ORDER_EDITED"]);
});

test("PATCH /api/orders/:id: the time window is checked on its final value", async () => {
  const draft = await newDraft({ deliveryTimeFrom: "07:00", deliveryTimeTo: "09:00" });
  const url = `/api/orders/${draft.id}`;
  assertError(await patch(url, { deliveryTimeTo: "06:00", actor: anna }), 400, "VALIDATION_ERROR");
  assert.equal(assertOk(await patch(url, { deliveryTimeTo: "10:00", actor: anna })).deliveryTimeTo, "10:00");
  assert.equal(assertOk(await patch(url, { deliveryTimeFrom: null, actor: anna })).deliveryTimeFrom, null);
});

test("PATCH /api/orders/:id: errors", async () => {
  const draft = await newDraft();
  assertError(await patch(`/api/orders/${draft.id}`, { actor: anna }), 400, "VALIDATION_ERROR"); // nothing to change
  assertError(await patch(`/api/orders/${draft.id}`, { deliveryDate: "soon", actor: anna }), 400, "VALIDATION_ERROR");
  assertError(await patch("/api/orders/nope", { deliveryAddress: "x", actor: anna }), 404, "NOT_FOUND");
  const approved = await newApproved();
  assertError(await patch(`/api/orders/${approved.id}`, { deliveryAddress: "x", actor: anna }), 409, "INVALID_TRANSITION");
});

test("PATCH line: a quantity change records who did it and what it was before", async () => {
  const draft = await newDraft();
  const line = draft.lines[0];
  const edited = assertOk(await patch(`/api/orders/${draft.id}/lines/${line.id}`, { qty: 7, actor: anna }));
  assert.doesNotThrow(() => OrderLine.parse(edited));
  assert.equal(edited.qty, 7);
  assert.equal(edited.humanValue.qty, 7);
  assert.equal(edited.humanValue.by, "Anna");
  const events = assertOk(await get(`/api/orders/${draft.id}/timeline`));
  const event = events.at(-1);
  assert.equal(event.type, "LINE_EDITED");
  assert.equal(event.actor, "Anna");
  assert.equal(event.payload.before.qty, 2);
  assert.equal(event.payload.after.qty, 7);
});

test("PATCH line: a new product brings its unit; no product means Needs review again", async () => {
  const draft = await newDraft();
  const url = `/api/orders/${draft.id}/lines/${draft.lines[0].id}`;
  const swapped = assertOk(await patch(url, { sku: "FOG-PU-750", actor: anna }));
  assert.equal(swapped.product.sku, "FOG-PU-750");
  assert.equal(swapped.unit, "burk");
  assert.deepEqual(swapped.flags, []);
  const none = assertOk(await patch(url, { sku: null, actor: anna }));
  assert.equal(none.product, null);
  assert.ok(none.flags.includes("NO_MATCH"));
  assertError(await post(`/api/orders/${draft.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
});

test("PATCH line: a person fixing a flagged line clears the flag, and an unknown quantity sets one", async () => {
  const draft = await newDraft({ lines: [{ sku: "DOES-NOT-EXIST", qty: 1 }] });
  const url = `/api/orders/${draft.id}/lines/${draft.lines[0].id}`;
  const fixed = assertOk(await patch(url, { sku: "CEM-25", actor: anna }));
  assert.deepEqual(fixed.flags, []);
  assert.equal(fixed.needsReview, false);
  assert.ok(assertOk(await patch(url, { qty: null, actor: anna })).flags.includes("MISSING_QTY"));
  assertError(await post(`/api/orders/${draft.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
});

test("PATCH line: errors", async () => {
  const draft = await newDraft();
  const url = `/api/orders/${draft.id}/lines/${draft.lines[0].id}`;
  assertError(await patch(url, { actor: anna }), 400, "VALIDATION_ERROR"); // nothing to change
  assertError(await patch(url, { qty: 0, actor: anna }), 400, "VALIDATION_ERROR");
  assertError(await patch(url, { sku: "DOES-NOT-EXIST", actor: anna }), 400, "VALIDATION_ERROR");
  assertError(await patch(`/api/orders/${draft.id}/lines/nope`, { qty: 1, actor: anna }), 404, "NOT_FOUND");
  assertError(await patch(`/api/orders/nope/lines/${draft.lines[0].id}`, { qty: 1, actor: anna }), 404, "NOT_FOUND");
  const approved = await newApproved();
  assertError(await patch(`/api/orders/${approved.id}/lines/${approved.lines[0].id}`, { qty: 1, actor: anna }), 409, "INVALID_TRANSITION");
});

test("approve in Sweden: APPROVED, and a CSV is written and can be opened", async () => {
  const draft = await newDraft();
  const res = assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
  assert.doesNotThrow(() => ApproveResponse.parse(res));
  assert.equal(res.order.status, "APPROVED");
  assert.equal(res.export.connector, "ERP_SE_FILE");
  assert.equal(res.export.simulated, true);
  assert.equal(res.export.error, null);
  const csv = await fetch(API + res.export.url);
  assert.equal(csv.status, 200);
  assert.match(await csv.text(), /CEM-25/);
  assert.deepEqual(await timelineTypes(draft.id), ["ORDER_CREATED", "ORDER_APPROVED", "ERP_EXPORTED"]);
});

test("approve in Denmark: the order reaches the simulated ERP, and a retry there is safe", async () => {
  const draft = await newDraft({ country: "DK" });
  const res = assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
  assert.equal(res.export.connector, "ERP_DK_API");
  assert.match(res.export.reference, /^DK-ERP-\d{6}$/);
  assert.equal(res.export.url, null);
  const received = assertOk(await get("/simulated/erp-dk/orders"));
  const stored = received.find((s: { erpOrderId: string }) => s.erpOrderId === res.export.reference);
  assert.ok(stored);

  const retry = assertOk(await post("/simulated/erp-dk/orders", stored.order));
  assert.equal(retry.duplicate, true);
  assert.equal(retry.erpOrderId, res.export.reference);
  assert.equal(assertOk(await get("/simulated/erp-dk/orders")).length, received.length);
});

test("the simulated ERP refuses an invalid order", async () => {
  assert.equal((await post("/simulated/erp-dk/orders", { nonsense: true })).status, 422);
});

test("approve: errors", async () => {
  assertError(await post("/api/orders/nope/approve", { actor: anna }), 404, "NOT_FOUND");
  const blocked = await newDraft({ lines: [{ sku: "CEM-25", qty: 1 }, { sku: "DOES-NOT-EXIST", qty: 1 }] });
  const res = await post(`/api/orders/${blocked.id}/approve`, { actor: anna });
  assertError(res, 409, "INVALID_TRANSITION");
  assert.deepEqual(res.body.error.details.lines, [2]);
  assert.equal(assertOk(await get(`/api/orders/${blocked.id}`)).status, "DRAFT");
  const draft = await newDraft();
  assertError(await post(`/api/orders/${draft.id}/approve`, {}), 400, "VALIDATION_ERROR");
  assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
  assertError(await post(`/api/orders/${draft.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
});

test("approve: a flagged line with a product and a quantity waits for a person", async () => {
  const draft = await newDraft({ lines: [{ sku: "CEM-25", qty: 1 }, { sku: "FOG-PU-750", qty: 600 }] });
  assert.ok(draft.lines[1].flags.includes("QTY_OUT_OF_RANGE"));
  const res = await post(`/api/orders/${draft.id}/approve`, { actor: anna });
  assertError(res, 409, "INVALID_TRANSITION");
  assert.deepEqual(res.body.error.details, { lines: [2], orderFlags: [] });
  assert.equal(assertOk(await get(`/api/orders/${draft.id}`)).status, "DRAFT");
  assertOk(await patch(`/api/orders/${draft.id}/lines/${draft.lines[1].id}`, { qty: 6, actor: anna }));
  assert.equal(assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna })).order.status, "APPROVED");
});

test("approve: a missing delivery date or address waits for a person", async () => {
  const draft = await newDraft({ deliveryDate: null, deliveryAddress: null });
  const res = await post(`/api/orders/${draft.id}/approve`, { actor: anna });
  assertError(res, 409, "INVALID_TRANSITION");
  assert.deepEqual(res.body.error.details, { lines: [], orderFlags: ["MISSING_DELIVERY_DATE", "MISSING_DELIVERY_ADDRESS"] });
  assertOk(await patch(`/api/orders/${draft.id}`, { deliveryDate: "2099-01-15", deliveryAddress: "Storgatan 1", actor: anna }));
  assert.equal(assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna })).order.status, "APPROVED");
});

test("reject: REJECTED with the reason, and final", async () => {
  const draft = await newDraft();
  const order = assertOk(await post(`/api/orders/${draft.id}/reject`, { actor: anna, reason: "Customer cancelled" }));
  assert.equal(order.status, "REJECTED");
  assert.equal(order.rejectReason, "Customer cancelled");
  const events = assertOk(await get(`/api/orders/${draft.id}/timeline`));
  assert.equal(events.at(-1).type, "ORDER_REJECTED");
  assert.equal(events.at(-1).payload.reason, "Customer cancelled");
  assertError(await post(`/api/orders/${draft.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
  assertError(await post(`/api/orders/${draft.id}/reject`, { actor: anna, reason: "Again please" }), 409, "INVALID_TRANSITION");
});

test("reject: errors", async () => {
  const draft = await newDraft();
  assertError(await post(`/api/orders/${draft.id}/reject`, { actor: anna, reason: "no" }), 400, "VALIDATION_ERROR");
  assertError(await post(`/api/orders/${draft.id}/reject`, { actor: anna }), 400, "VALIDATION_ERROR");
  assertError(await post("/api/orders/nope/reject", { actor: anna, reason: "Customer cancelled" }), 404, "NOT_FOUND");
  const approved = await newApproved();
  assertError(await post(`/api/orders/${approved.id}/reject`, { actor: anna, reason: "Customer cancelled" }), 409, "INVALID_TRANSITION");
});

test("timeline: audit events oldest first, with who and which checkpoint; 404 for an unknown order", async () => {
  const draft = await newDraft();
  await patch(`/api/orders/${draft.id}`, { deliveryAddress: "Kungsgatan 2", actor: anna });
  const events = assertOk(await get(`/api/orders/${draft.id}/timeline`));
  for (const e of events) assert.doesNotThrow(() => AuditEvent.parse(e));
  assert.deepEqual(events.map((e: { type: string }) => e.type), ["ORDER_CREATED", "ORDER_EDITED"]);
  assert.ok(events[0].createdAt <= events[1].createdAt);
  assert.equal(events[1].actor, "Anna");
  assert.equal(events[1].actorRole, "ORDER_DESK");
  assert.equal(events[1].checkpoint, "CP1");
  assertError(await get("/api/orders/nope/timeline"), 404, "NOT_FOUND");
});
