// Automatic check that webshop and EDI JSON orders skip the AI (run from the repo root: npm run test:webshop).
// The API's model address points at a fake model server here that counts every call, so "skips the AI" is measured.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { apiClient, withTempApi } from "./temp-api";

const PORT = "4097";
const MODEL_PORT = 4096;
const call = apiClient(PORT);
const actor = { name: "Webshop", role: "ORDER_DESK" };

const structured = (channel: string, country: string, depot: string, lines: unknown[]) => ({
  channel,
  country,
  depot,
  customerRef: "Bygg & Montage Nord AB",
  deliveryDate: "2026-11-10",
  deliveryAddress: "Storgatan 1, Stockholm",
  lines,
  actor,
});
const lines = [{ sku: "CEM-25", qty: 12, rawText: "Cement x 12" }, { sku: "FOG-PU-750", qty: 2 }];

async function run(modelCalls: () => number) {
  const step = (name: string) => console.log(`OK   ${name}`);
  const types = async (id: string) => (await call("GET", `/api/orders/${id}/timeline`)).body.map((e: { type: string }) => e.type);

  let res = await call("POST", "/api/intake/text", { country: "SE", depot: "Stockholm Nord", text: `20 cement ${Date.now()}`, actor });
  assert.equal(res.status, 503);
  assert.equal(res.body.error.code, "AI_UNAVAILABLE");
  assert.ok(modelCalls() > 0, "a text order must reach the fake model, or counting proves nothing");
  step(`Control: a text order does call the model (${modelCalls()} calls), and the model is down`);

  const before = modelCalls();
  res = await call("POST", "/api/intake/structured", structured("WEBSHOP", "SE", "Stockholm Nord", lines));
  assert.equal(res.status, 201);
  const order = res.body;
  assert.equal(modelCalls(), before, "a webshop order must not call the model");
  assert.equal(order.channel, "WEBSHOP");
  assert.equal(order.status, "DRAFT");
  assert.equal(order.ai, null);
  assert.deepEqual(order.source, { kind: "structured", system: "Webshop" });
  step("Webshop order: 201 with no model call and no AI run, while the model is down");

  assert.deepEqual(order.lines.map((l: { product: { sku: string }; qty: number }) => [l.product.sku, l.qty]), [["CEM-25", 12], ["FOG-PU-750", 2]]);
  assert.deepEqual(order.lines.map((l: { rawText: string }) => l.rawText), ["Cement x 12", "2 x FOG-PU-750"]);
  assert.deepEqual(order.lines.map((l: { flags: string[] }) => l.flags), [[], []]);
  assert.deepEqual(order.flags, []);
  step("Lines are stored exactly as sent, with nothing flagged");

  assert.deepEqual(await types(order.id), ["ORDER_CREATED"]);
  step("The timeline has ORDER_CREATED and no AI_EXTRACTED");

  res = await call("POST", "/api/intake/structured", structured("EDI", "SE", "Stockholm Nord", lines));
  assert.equal(res.status, 201);
  assert.equal(modelCalls(), before);
  assert.deepEqual(res.body.source, { kind: "structured", system: "EDI" });
  step("EDI order: the same, no model call");

  res = await call("PUT", "/api/country-config/SE", {
    enabledCheckpoints: ["CP1", "CP2", "CP3"],
    connector: "ERP_SE_FILE",
    aiEnabled: false,
    actor: { name: "Maria", role: "SUPERVISOR" },
  });
  assert.equal(res.status, 200);
  res = await call("POST", "/api/intake/structured", structured("WEBSHOP", "SE", "Stockholm Nord", lines));
  assert.equal(res.status, 201);
  step("Still accepted when the AI is switched off for the country");

  res = await call("POST", "/api/intake/structured", structured("WEBSHOP", "NO", "Drammen", lines));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, "APPROVED");
  step("Norway has no review step: a complete webshop order is approved straight away");

  res = await call("POST", "/api/intake/structured", structured("WEBSHOP", "SE", "Stockholm Nord", [{ sku: "DOES-NOT-EXIST", qty: 1 }]));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, "DRAFT");
  assert.ok(res.body.lines[0].flags.includes("UNKNOWN_SKU"));
  assert.equal((await call("POST", `/api/orders/${res.body.id}/approve`, { actor })).status, 409);
  step("Skipping the AI does not skip the rules: an unknown SKU is flagged and cannot be approved");

  for (const [what, body] of [
    ["AI channel", structured("TEXT", "SE", "Stockholm Nord", lines)],
    ["no lines", structured("WEBSHOP", "SE", "Stockholm Nord", [])],
    ["quantity 0", structured("WEBSHOP", "SE", "Stockholm Nord", [{ sku: "CEM-25", qty: 0 }])],
  ] as const) {
    res = await call("POST", "/api/intake/structured", body);
    assert.equal(res.status, 400, what);
    assert.equal(res.body.error.code, "VALIDATION_ERROR", what);
  }
  assert.equal(modelCalls(), before);
  step("Bad JSON input is refused with 400");
}

async function main() {
  let calls = 0;
  const model = createServer((req, res) => {
    calls += 1;
    req.resume();
    res.writeHead(500, { "content-type": "application/json" });
    res.end('{"error":{"message":"fake model is down"}}');
  });
  await new Promise<void>((resolve) => model.listen(MODEL_PORT, resolve));
  try {
    await withTempApi(
      {
        dbName: "agmd_webshop_check",
        port: PORT,
        env: { AI_API_KEY: "fake-key", GEMINI_API_KEY: "", AI_BASE_URL: `http://localhost:${MODEL_PORT}/v1`, AI_MODEL: "fake-model" },
      },
      () => run(() => calls),
    );
    console.log("\nPASSED: webshop and EDI orders skip the AI.");
  } finally {
    model.close();
  }
}

main().catch((err) => {
  console.error("\nFAILED:", err);
  process.exit(1);
});
