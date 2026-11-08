// Endpoint 8b: POST /api/orders/:id/export sends an approved order to the ERP again after the first export failed.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ErpExport } from "@agmd/shared";
import { anna, assertError, assertOk, get, maria, newDraft, post, put, timelineTypes } from "./helpers";

const erpDown = async (down: boolean) => assertOk(await put("/simulated/erp-dk/status", { down }));

test("ERP down at approval: the order stays approved, and a retry sends it once the ERP is back", async () => {
  const draft = await newDraft({ country: "DK" });
  await erpDown(true);
  try {
    const approved = assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
    assert.equal(approved.order.status, "APPROVED");
    assert.match(approved.export.error, /ERP Denmark answered 503/);

    // Still down: the retry is answered, fails again and is logged again.
    const stillDown = assertOk(await post(`/api/orders/${draft.id}/export`, { actor: maria }));
    assert.doesNotThrow(() => ErpExport.parse(stillDown));
    assert.match(stillDown.error, /503/);
    assert.equal(stillDown.reference, null);

    await erpDown(false);
    const sent = assertOk(await post(`/api/orders/${draft.id}/export`, { actor: maria }));
    assert.equal(sent.error, null);
    assert.equal(sent.connector, "ERP_DK_API");
    assert.match(sent.reference, /^DK-ERP-\d{6}$/);
  } finally {
    await erpDown(false);
  }

  assert.deepEqual(await timelineTypes(draft.id), [
    "ORDER_CREATED",
    "ORDER_APPROVED",
    "ERP_EXPORT_FAILED",
    "ERP_EXPORT_FAILED",
    "ERP_EXPORTED",
  ]);
  const events = assertOk(await get(`/api/orders/${draft.id}/timeline`));
  const last = events.at(-1);
  assert.equal(last.actor, "Maria");
  assert.equal(last.payload.retry, true);
  assert.equal(assertOk(await get(`/api/orders/${draft.id}`)).status, "APPROVED");

  // Already in the ERP: nothing to send again.
  assertError(await post(`/api/orders/${draft.id}/export`, { actor: maria }), 409, "NOTHING_TO_RETRY");
});

test("retry export: errors", async () => {
  assertError(await post("/api/orders/nope/export", { actor: maria }), 404, "NOT_FOUND");
  const draft = await newDraft({ country: "DK" });
  assertError(await post(`/api/orders/${draft.id}/export`, {}), 400, "VALIDATION_ERROR");
  // Not approved yet: there is no export to retry.
  assertError(await post(`/api/orders/${draft.id}/export`, { actor: maria }), 409, "INVALID_TRANSITION");
  // Approved and exported the first time: nothing failed.
  assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
  assertError(await post(`/api/orders/${draft.id}/export`, { actor: maria }), 409, "NOTHING_TO_RETRY");
});

test("the simulated ERP's down switch only takes a boolean", async () => {
  assertError(await put("/simulated/erp-dk/status", { down: "yes" }), 400, "VALIDATION_ERROR");
});
