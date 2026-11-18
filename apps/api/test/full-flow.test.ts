// One order through all three checkpoints, the way the demo runs it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { allCheckpointsOn, DEPOT, anna, assertOk, eanOf, get, johan, newMessage, patch, post, postPhoto, readAnswer, scan, setModel } from "./helpers";

// Sweden runs only CP1 in the Round 3 pilot. These tests pick and load Swedish orders.
allCheckpointsOn("SE");

test("Sweden: a message becomes a loaded order, and the timeline tells the whole story", async () => {
  // CP1: the AI drafts, and it could not read one quantity.
  await setModel("ok", { read: readAnswer([{ text: "Cement 25 kg", qty: null, unit: "säck" }, { text: "Fogskum 750 ml", qty: 1 }]) });
  const draft = assertOk(await post("/api/intake/text", { country: "SE", depot: DEPOT.SE, text: newMessage(), actor: anna }), 201);
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.lines[0].needsReview, true);
  assert.equal((await post(`/api/orders/${draft.id}/approve`, { actor: anna })).status, 409);

  // A person fixes it and approves. The order reaches the (simulated) ERP.
  assert.equal(assertOk(await patch(`/api/orders/${draft.id}/lines/${draft.lines[0].id}`, { qty: 2, actor: anna })).needsReview, false);
  const approved = assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna }));
  assert.equal(approved.order.status, "APPROVED");
  assert.equal(approved.export.error, null);

  // CP3 refuses a photo before picking.
  assert.equal((await postPhoto(draft.id)).status, 409);

  // CP2: a wrong item is caught, and closing short is blocked until there is a written reason.
  assert.equal(assertOk(await scan(draft.id, eanOf("TEJ-VAV-50"))).result, "WRONG_ITEM");
  assert.equal(assertOk(await scan(draft.id, eanOf("CEM-25"))).result, "OK");
  assert.equal(assertOk(await scan(draft.id, eanOf("FOG-PU-750"))).result, "OK");
  assert.equal((await post(`/api/orders/${draft.id}/picking/close`, { actor: johan })).status, 409);
  const picked = assertOk(await post(`/api/orders/${draft.id}/picking/close`, { actor: johan, override: { reason: "1 bag out of stock" } }));
  assert.equal(picked.status, "PICKED");

  // CP3: the photo closes the order.
  assertOk(await postPhoto(draft.id), 201);
  assert.equal(assertOk(await get(`/api/orders/${draft.id}`)).status, "LOADED");

  const events = assertOk(await get(`/api/orders/${draft.id}/timeline`));
  const story = events.map((e: { type: string; payload: { result?: string } }) => (e.type === "ITEM_SCANNED" ? `SCAN:${e.payload.result}` : e.type));
  assert.deepEqual(story, [
    "ORDER_CREATED",
    "AI_EXTRACTED",
    "LINE_EDITED",
    "ORDER_APPROVED",
    "ERP_EXPORTED",
    "LOAD_BLOCKED",
    "PICKING_STARTED",
    "SCAN:WRONG_ITEM",
    "SCAN:OK",
    "SCAN:OK",
    "CLOSE_BLOCKED",
    "OVERRIDE",
    "PICKING_CLOSED",
    "PHOTO_ATTACHED",
  ]);
});
