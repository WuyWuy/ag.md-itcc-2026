// Endpoint 20: a customer complaint saved on the order it is about (D-030), shown on that order's Timeline.
import { test } from "node:test";
import assert from "node:assert/strict";
import { anna, assertError, assertOk, newDraft, post, timelineTypes } from "./helpers";

test("a complaint is saved on the order it is about and shows on its Timeline", async () => {
  const order = await newDraft({ channel: "MANUAL", customerRef: "Erik Sandberg" });
  const maria = { name: "Maria", role: "SUPERVISOR" };
  const res = await post(`/api/orders/${order.id}/complaints`, { actor: maria, via: "PHONE", text: "  2 bags of cement were missing  " });
  const saved = assertOk(res, 201);
  assert.equal(saved.type, "COMPLAINT_RECEIVED");
  assert.equal(saved.orderId, order.id);
  assert.equal(saved.checkpoint, null);
  assert.equal(saved.actor, "Maria");
  assert.deepEqual(saved.payload, { via: "PHONE", text: "2 bags of cement were missing" });
  assert.deepEqual((await timelineTypes(order.id)).slice(-1), ["COMPLAINT_RECEIVED"]);
});

test("a complaint needs a known order, a channel and at least 5 characters", async () => {
  const order = await newDraft({ channel: "MANUAL" });
  assertError(await post("/api/orders/no-such-order/complaints", { actor: anna, via: "PHONE", text: "Missing bags" }), 404, "NOT_FOUND");
  assertError(await post(`/api/orders/${order.id}/complaints`, { actor: anna, via: "FAX", text: "Missing bags" }), 400, "VALIDATION_ERROR");
  assertError(await post(`/api/orders/${order.id}/complaints`, { actor: anna, via: "PHONE", text: "    no " }), 400, "VALIDATION_ERROR");
});
