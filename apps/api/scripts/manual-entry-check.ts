// Automatic check of manual order entry when the AI is off (run from the repo root: npm run test:manual-entry).
// Starts the real API on its own temporary database and drops that database afterwards, so dev data is not touched.
import "dotenv/config";
import assert from "node:assert/strict";
import { execSync, spawn } from "node:child_process";
import { unlink } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { FILES_URL_PREFIX, STORAGE_DIR } from "../src/lib/storage";

const DB_NAME = "agmd_manual_entry_check";
const PORT = "4099";
const BASE = `http://localhost:${PORT}`;
const anna = { name: "Anna", role: "ORDER_DESK" };

type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

async function call(method: string, url: string, body?: unknown): Promise<Res> {
  const res = await fetch(BASE + url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const manual = (country: string, depot: string, lines: unknown[]) => ({
  country,
  depot,
  channel: "MANUAL",
  customerRef: "Erik Sandberg",
  deliveryDate: "2026-11-10",
  deliveryAddress: "Storgatan 1, Stockholm",
  lines,
  actor: anna,
});
const cement = { sku: "CEM-25", qty: 20 };
const foam = { sku: "FOG-PU-750", qty: 2 };

async function run() {
  const step = (name: string) => console.log(`OK   ${name}`);
  const text = (country: string, depot: string) => call("POST", "/api/intake/text", { country, depot, text: "20 cement", actor: anna });
  const types = async (id: string) => (await call("GET", `/api/orders/${id}/timeline`)).body.map((e: { type: string }) => e.type);

  let res = await text("NO", "Drammen");
  assert.equal(res.status, 503);
  assert.equal(res.body.error.code, "AI_UNAVAILABLE");
  step("Norway has the AI off: reading a message answers 503 AI_UNAVAILABLE");

  res = await text("SE", "Stockholm Nord");
  assert.equal(res.status, 503);
  assert.equal(res.body.error.code, "AI_UNAVAILABLE");
  step("AI on but not reachable (no key): also 503 AI_UNAVAILABLE, the web then offers manual entry");

  res = await call("PUT", "/api/country-config/SE", {
    enabledCheckpoints: ["CP1", "CP2", "CP3"],
    connector: "ERP_SE_FILE",
    aiEnabled: false,
    actor: { name: "Maria", role: "SUPERVISOR" },
  });
  assert.equal(res.status, 200);
  const config = (await call("GET", "/api/country-config")).body.find((c: { country: string }) => c.country === "SE");
  assert.equal(config.aiEnabled, false);
  res = await text("SE", "Stockholm Nord");
  assert.equal(res.status, 503);
  assert.match(res.body.error.message, /switched off/);
  step("Switching the AI off for Sweden shows in the config the web reads, and blocks reading");

  res = await call("POST", "/api/intake/structured", manual("SE", "Stockholm Nord", [cement, foam]));
  assert.equal(res.status, 201);
  const draft = res.body;
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.channel, "MANUAL");
  assert.deepEqual(draft.source, { kind: "structured", system: "Manual" });
  assert.equal(draft.ai, null);
  assert.equal(draft.lines.length, 2);
  assert.equal(draft.lines[0].product.sku, "CEM-25");
  assert.equal(draft.lines[0].qty, 20);
  assert.deepEqual(draft.lines[0].flags, []);
  assert.deepEqual(await types(draft.id), ["ORDER_CREATED"]);
  step("Sweden, AI off: a typed order is saved as DRAFT, with no AI run and no AI event on the timeline");

  res = await call("GET", "/api/orders?country=SE&status=DRAFT");
  assert.ok(res.body.some((o: { id: string }) => o.id === draft.id));
  step("The typed order shows up in the Inbox list");

  res = await call("POST", `/api/orders/${draft.id}/approve`, { actor: anna });
  assert.equal(res.status, 200);
  assert.equal(res.body.order.status, "APPROVED");
  assert.equal(res.body.export.error, null);
  if (res.body.export.url) await unlink(path.join(STORAGE_DIR, res.body.export.url.slice(FILES_URL_PREFIX.length))).catch(() => {});
  step("A person approves it at review and it is exported to the ERP like any other order");

  res = await call("POST", "/api/intake/structured", manual("NO", "Drammen", [cement]));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, "APPROVED");
  const norway = res.body;
  assert.deepEqual(await types(norway.id), ["ORDER_CREATED", "ORDER_APPROVED"]);
  step("Norway has no review step: a complete typed order is approved straight away");

  const ean = (await call("GET", "/api/products?q=CEM-25")).body.find((p: { sku: string }) => p.sku === "CEM-25").ean;
  res = await call("POST", `/api/orders/${norway.id}/scans`, { code: ean, actor: { name: "Johan", role: "PICKER" } });
  assert.equal(res.status, 200);
  assert.equal(res.body.result, "OK");
  step("The picker can scan it right away");

  res = await call("POST", "/api/intake/structured", manual("NO", "Drammen", [{ sku: "DOES-NOT-EXIST", qty: 1 }]));
  assert.equal(res.status, 201);
  assert.equal(res.body.status, "DRAFT");
  assert.ok(res.body.lines[0].flags.includes("UNKNOWN_SKU"));
  step("An unknown product is not approved: it stays DRAFT and flagged, even in Norway");

  for (const [what, lines] of [["no lines", []], ["quantity 0", [{ sku: "CEM-25", qty: 0 }]]] as const) {
    res = await call("POST", "/api/intake/structured", manual("SE", "Stockholm Nord", [...lines]));
    assert.equal(res.status, 400, what);
    assert.equal(res.body.error.code, "VALIDATION_ERROR", what);
  }
  step("A typed order with no lines or quantity 0 is refused with 400");
}

async function main() {
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) throw new Error("DATABASE_URL is missing. Copy apps/api/.env.example to apps/api/.env first.");
  const url = new URL(devUrl);
  url.pathname = `/${DB_NAME}`;
  const env = { ...process.env, DATABASE_URL: url.toString(), PORT, AI_API_KEY: "", GEMINI_API_KEY: "" };

  const admin = new PrismaClient({ datasources: { db: { url: devUrl } } });
  // Postgres may still be starting if the container was only just brought up.
  for (let i = 0; ; i++) {
    try {
      await admin.$queryRaw`SELECT 1`;
      break;
    } catch (err) {
      if (i >= 30) throw err;
      await sleep(1000);
    }
  }
  const dropDb = () => admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${DB_NAME}" WITH (FORCE)`);

  await dropDb();
  await admin.$executeRawUnsafe(`CREATE DATABASE "${DB_NAME}"`);
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { env, stdio: ["ignore", "ignore", "inherit"] });
  try {
    execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
    execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
    for (let i = 0; ; i++) {
      const up = await fetch(`${BASE}/health`).then((r) => r.ok, () => false);
      if (up) break;
      if (i >= 60) throw new Error(`The API did not start on port ${PORT}`);
      await sleep(500);
    }
    await run();
    console.log("\nPASSED: manual entry with the AI off works.");
  } finally {
    server.kill();
    await sleep(300);
    await dropDb().catch((err) => console.error(`Could not drop ${DB_NAME}:`, err));
    await admin.$disconnect();
  }
}

main().catch((err) => {
  console.error("\nFAILED:", err);
  process.exit(1);
});
