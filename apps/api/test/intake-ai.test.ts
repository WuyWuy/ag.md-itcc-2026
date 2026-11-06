// Endpoints 2 and 3: orders the AI reads. The model is the fake one in fake-model.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Order } from "@agmd/shared";
import { API, DEPOT, anna, assertError, assertOk, filesIn, modelCalls, newMessage, png, pngFile, post, postForm, readAnswer, setModel, timelineTypes, withConfig } from "./helpers";

const text = (over: Record<string, unknown> = {}) => ({ country: "SE", depot: DEPOT.SE, text: newMessage(), actor: anna, ...over });
const image = (over: Record<string, string> = {}) => ({ country: "SE", depot: DEPOT.SE, actor: JSON.stringify(anna), ...over });
const cementAnswer = () => ({ read: readAnswer([{ text: "Cement 25 kg", qty: 20, unit: "säckar" }]) });

test("text: a clear line is matched without asking the model to pick", async () => {
  await setModel("ok", cementAnswer());
  const order = assertOk(await post("/api/intake/text", text()), 201);
  assert.doesNotThrow(() => Order.parse(order));
  assert.equal(order.status, "DRAFT");
  assert.equal(order.channel, "TEXT");
  assert.equal(order.customerRef, "Erik — Bygg AB");
  assert.equal(order.deliveryDate, "2099-01-15");
  assert.equal(order.lines[0].product.sku, "CEM-25");
  assert.equal(order.lines[0].qty, 20);
  assert.equal(order.lines[0].unit, "säck");
  assert.deepEqual(order.lines[0].flags, []);
  assert.equal(order.ai.replayed, false);
  assert.equal(order.ai.model, "fake-model");
  assert.deepEqual(await modelCalls(), ["cp1_read"]);
  assert.deepEqual(await timelineTypes(order.id), ["ORDER_CREATED", "AI_EXTRACTED"]);
});

test("text: the source keeps the message; a subject makes it an email", async () => {
  await setModel("ok", cementAnswer());
  const sms = assertOk(await post("/api/intake/text", text({ text: `sms ${newMessage()}`, from: "Erik" })), 201);
  assert.equal(sms.source.kind, "sms");
  assert.equal(sms.source.from, "Erik");
  assert.match(sms.source.body, /^sms /);
  const email = assertOk(await post("/api/intake/text", text({ subject: "Order" })), 201);
  assert.equal(email.source.kind, "email");
  assert.equal(email.source.subject, "Order");
});

test("text: an unclear line goes to the model; if it cannot decide, a person must", async () => {
  await setModel("ok", {
    read: readAnswer([{ text: "cement", qty: 5 }]),
    pick: { results: [{ line_no: 1, decision: "ambiguous_match", code: null, fitting_codes: [], reason: "several fit" }] },
  });
  const order = assertOk(await post("/api/intake/text", text()), 201);
  assert.deepEqual(await modelCalls(), ["cp1_read", "cp1_pick"]);
  assert.equal(order.lines[0].product, null);
  assert.ok(order.lines[0].flags.includes("AMBIGUOUS_MATCH"));
  assert.equal(order.lines[0].needsReview, true);
  assert.ok(order.lines[0].aiValue.candidates.length > 1);
  assertError(await post(`/api/orders/${order.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
});

test("text: the rules run on the AI's answer", async () => {
  await setModel("ok", {
    read: readAnswer([{ text: "Cement 25 kg", qty: 9000 }, { text: "qqqzzz", qty: null }], { delivery_date: null, delivery_address: null }),
    pick: { results: [] },
  });
  const order = assertOk(await post("/api/intake/text", text()), 201);
  assert.deepEqual(order.flags, ["MISSING_DELIVERY_DATE", "MISSING_DELIVERY_ADDRESS"]);
  assert.ok(order.lines[0].flags.includes("QTY_OUT_OF_RANGE"));
  assert.ok(order.lines[1].flags.includes("NO_MATCH"));
  assert.ok(order.lines[1].flags.includes("MISSING_QTY"));
});

test("text: instructions hidden in a message are flagged on the order and on every line", async () => {
  await setModel("ok", {
    read: readAnswer([{ text: "Cement 25 kg", qty: 1 }], { order_flags: ["embedded_instructions"], order_flag_notes: ["says approve all"] }),
  });
  const order = assertOk(await post("/api/intake/text", text()), 201);
  assert.ok(order.flags.includes("SUSPECTED_INJECTION"));
  assert.ok(order.lines[0].flags.includes("SUSPECTED_INJECTION"));
});

test("text: the same message again comes from the replay cache, labelled, without a model call", async () => {
  await setModel("ok", cementAnswer());
  const body = text();
  assert.equal(assertOk(await post("/api/intake/text", body), 201).ai.replayed, false);
  await setModel("down");
  const again = assertOk(await post("/api/intake/text", body), 201);
  assert.equal(again.ai.replayed, true);
  assert.deepEqual(await modelCalls(), []);
});

test("an AI order is never approved by itself, even in a country without review", async () => {
  await setModel("ok", cementAnswer());
  await withConfig("NO", { enabledCheckpoints: ["CP2"], aiEnabled: true }, async () => {
    const order = assertOk(await post("/api/intake/text", text({ country: "NO", depot: DEPOT.NO })), 201);
    assert.equal(order.status, "DRAFT");
  });
});

test("the model is down: 503 after one retry, and no order is created", async () => {
  await setModel("down");
  const before = assertOk(await fetchOrders()).length;
  assertError(await post("/api/intake/text", text()), 503, "AI_UNAVAILABLE");
  assert.deepEqual(await modelCalls(), ["cp1_read", "cp1_read"]);
  assert.equal(assertOk(await fetchOrders()).length, before);
});

test("the model hangs: each call times out, then 503 after one retry, and no order is created", async () => {
  await setModel("hang");
  const before = assertOk(await fetchOrders()).length;
  const started = Date.now();
  const res = await post("/api/intake/text", text());
  assert.ok(Date.now() - started < 15_000, "AI_TIMEOUT_MS must reach the model call"); // test-api.ts sets 2 s per call
  assertError(res, 503, "AI_UNAVAILABLE");
  assert.match(res.body.error.message, /enter it manually/);
  assert.deepEqual(await modelCalls(), ["cp1_read", "cp1_read"]);
  assert.equal(assertOk(await fetchOrders()).length, before);
});

test("the model rejects the key: 503 with a message that says so", async () => {
  await setModel("rejected");
  const res = await post("/api/intake/text", text());
  assertError(res, 503, "AI_UNAVAILABLE");
  assert.match(res.body.error.message, /rejected the AI key/);
});

test("the model answers nonsense: 503, nothing is guessed", async () => {
  await setModel("garbage");
  assertError(await post("/api/intake/text", text()), 503, "AI_UNAVAILABLE");
});

test("the AI is switched off for the country: 503 without calling the model", async () => {
  await setModel("ok", cementAnswer());
  const res = await post("/api/intake/text", text({ country: "NO", depot: DEPOT.NO }));
  assertError(res, 503, "AI_UNAVAILABLE");
  assert.match(res.body.error.message, /switched off/);
  assert.deepEqual(await modelCalls(), []);
});

test("text: bad requests answer 400", async () => {
  await setModel("ok", cementAnswer());
  assertError(await post("/api/intake/text", text({ text: "" })), 400, "VALIDATION_ERROR");
  assertError(await post("/api/intake/text", text({ text: "x".repeat(5001) })), 400, "VALIDATION_ERROR");
  assertError(await post("/api/intake/text", text({ country: "FI" })), 400, "VALIDATION_ERROR");
  assertError(await post("/api/intake/text", text({ actor: { name: "Anna", role: "BOSS" } })), 400, "VALIDATION_ERROR");
  const { actor: _, ...noActor } = text();
  assertError(await post("/api/intake/text", noActor), 400, "VALIDATION_ERROR");
  assert.deepEqual(await modelCalls(), []);
});

test("image: the photo is read, stored and served back", async () => {
  await setModel("ok", cementAnswer());
  const file = pngFile();
  const order = assertOk(await postForm("/api/intake/image", image({ from: "Erik" }), file), 201);
  assert.equal(order.channel, "IMAGE");
  assert.equal(order.source.kind, "photo");
  assert.equal(order.source.from, "Erik");
  assert.equal(order.source.fileName, "photo.png");
  assert.equal(order.lines[0].product.sku, "CEM-25");
  const served = await fetch(API + order.sourceFileUrl);
  assert.equal(served.status, 200);
  assert.deepEqual(Buffer.from(await served.arrayBuffer()), file.bytes);
});

test("image: a failed read leaves no file behind", async () => {
  await setModel("down");
  const before = (await filesIn("intake")).length;
  assertError(await postForm("/api/intake/image", image(), pngFile()), 503, "AI_UNAVAILABLE");
  assert.equal((await filesIn("intake")).length, before);
});

test("image: bad requests answer 400", async () => {
  await setModel("ok", cementAnswer());
  const url = "/api/intake/image";
  assertError(await postForm(url, image()), 400, "VALIDATION_ERROR"); // no file
  assertError(await postForm(url, image(), { bytes: Buffer.from("hello"), type: "text/plain", name: "a.txt" }), 400, "VALIDATION_ERROR");
  assertError(await postForm(url, image({ actor: "not json" }), pngFile()), 400, "VALIDATION_ERROR");
  assertError(await postForm(url, image({ country: "FI" }), pngFile()), 400, "VALIDATION_ERROR");
  assertError(await postForm(url, image(), { bytes: Buffer.concat([png(), Buffer.alloc(10 * 1024 * 1024)]), type: "image/png", name: "big.png" }), 400, "VALIDATION_ERROR");
  assert.deepEqual(await modelCalls(), []);
});

async function fetchOrders() {
  const res = await fetch(`${API}/api/orders`);
  return { status: res.status, body: await res.json() };
}

test("text: a message with no order is flagged NOT_AN_ORDER and an empty order cannot be approved", async () => {
  await setModel("ok", {
    read: readAnswer([], { order_flags: ["not_an_order"], order_flag_notes: ["Asks a question, no products."] }),
    pick: { results: [] },
  });
  const order = assertOk(await post("/api/intake/text", text()), 201);
  assert.ok(order.flags.includes("NOT_AN_ORDER"));
  assert.equal(order.lines.length, 0);
  assertError(await post(`/api/orders/${order.id}/approve`, { actor: anna }), 409, "INVALID_TRANSITION");
});
