// Endpoint 13: CP3 loading photo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LoadingPhoto } from "@agmd/shared";
import { allCheckpointsOn, API, assertError, assertOk, filesIn, get, newApproved, newDraft, newPicked, png, postPhoto, pngFile, timelineTypes, withConfig } from "./helpers";

// Sweden runs only CP1 in the Round 3 pilot. These tests pick and load Swedish orders.
allCheckpointsOn("SE");

test("a picked order: the photo is stored and served back, and the order is LOADED", async () => {
  const order = await newPicked();
  const file = pngFile();
  const photo = assertOk(await postPhoto(order.id, {}, file), 201);
  assert.doesNotThrow(() => LoadingPhoto.parse(photo));
  assert.equal(photo.orderId, order.id);
  assert.equal(photo.actor, "Lars");
  assert.match(photo.url, /^\/files\/loading\//);
  const served = await fetch(API + photo.url);
  assert.equal(served.status, 200);
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), file.bytes);
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "LOADED");
  const events = assertOk(await get(`/api/orders/${order.id}/timeline`));
  assert.equal(events.at(-1).type, "PHOTO_ATTACHED");
  assert.equal(events.at(-1).checkpoint, "CP3");
});

test("one photo per order: a second is refused and is not counted as a blocked load", async () => {
  const order = await newPicked();
  assertOk(await postPhoto(order.id), 201);
  const before = (await filesIn("loading")).length;
  const res = await postPhoto(order.id);
  assertError(res, 409, "INVALID_TRANSITION");
  assert.match(res.body.error.message, /already has/);
  assert.equal((await filesIn("loading")).length, before);
  assert.ok(!(await timelineTypes(order.id)).includes("LOAD_BLOCKED"));
});

test("an order that is not ready is refused, the attempt is kept, and no file is stored", async () => {
  const before = (await filesIn("loading")).length;
  for (const order of [await newDraft(), await newApproved()]) {
    const res = await postPhoto(order.id);
    assertError(res, 409, "INVALID_TRANSITION");
    assert.match(res.body.error.message, /needs a PICKED order/);
    assert.equal((await timelineTypes(order.id)).at(-1), "LOAD_BLOCKED");
  }
  assert.equal((await filesIn("loading")).length, before);
});

test("privacy: faces that are not blurred are refused and never stored", async () => {
  const order = await newPicked();
  const before = (await filesIn("loading")).length;
  assertError(await postPhoto(order.id, { facesDetected: "2", blurred: "false" }), 400, "VALIDATION_ERROR");
  assert.equal((await filesIn("loading")).length, before);
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "PICKED");
});

test("privacy: blurred faces are accepted, and the count is kept", async () => {
  const order = await newPicked();
  const photo = assertOk(await postPhoto(order.id, { facesDetected: "2", blurred: "true" }), 201);
  assert.equal(photo.facesDetected, 2);
  assert.equal(photo.blurred, true);
});

test("the file type comes from its bytes, not from what the client claims", async () => {
  const order = await newPicked();
  assertError(await postPhoto(order.id, {}, { bytes: Buffer.from("<html>not a photo</html>"), type: "image/png", name: "a.png" }), 400, "VALIDATION_ERROR");
  assert.equal(assertOk(await postPhoto(order.id, {}, { bytes: png(), type: "application/octet-stream", name: "a.bin" }), 201).blurred, true);
});

test("bad requests answer 400, and an unknown order 404", async () => {
  const order = await newPicked();
  assertError(await postPhoto(order.id, {}, { bytes: Buffer.concat([png(), Buffer.alloc(5 * 1024 * 1024)]), type: "image/png", name: "big.png" }), 400, "VALIDATION_ERROR");
  assertError(await postPhoto(order.id, { actor: "not json" }), 400, "VALIDATION_ERROR");
  assertError(await postPhoto(order.id, { actor: '{"name":"Lars"}' }), 400, "VALIDATION_ERROR");
  assertError(await postPhoto(order.id, { facesDetected: "-1" }), 400, "VALIDATION_ERROR");
  assertError(await postPhoto(order.id, { blurred: "maybe" }), 400, "VALIDATION_ERROR");
  assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "PICKED");
  assertError(await postPhoto("nope"), 404, "NOT_FOUND");
});

test("a country without CP3: refused as CHECKPOINT_DISABLED", async () => {
  const denmark = await newApproved({ country: "DK" });
  assertError(await postPhoto(denmark.id), 409, "CHECKPOINT_DISABLED");
  assert.ok(!(await timelineTypes(denmark.id)).includes("LOAD_BLOCKED"));
});

test("a country with CP3 but no picking: an approved order can load directly", async () => {
  await withConfig("SE", { enabledCheckpoints: ["CP1", "CP3"] }, async () => {
    const order = await newApproved();
    assertOk(await postPhoto(order.id), 201);
    assert.equal(assertOk(await get(`/api/orders/${order.id}`)).status, "LOADED");
  });
});
