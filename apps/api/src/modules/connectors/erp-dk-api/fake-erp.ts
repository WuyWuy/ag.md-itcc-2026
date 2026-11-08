import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import { z } from "zod";
import { parse } from "../../../lib/http";
import { STORAGE_DIR } from "../../../lib/storage";
import { DkErpOrder } from "./payload";

// The SIMULATED Danish ERP itself: a tiny JSON API mounted at /simulated/erp-dk.
// It is not part of our product; it stands in for the customer's ERP so the connector makes a real HTTP call.
// Received orders are kept as JSON files in apps/api/storage/exports/dk/ (survive a restart, easy to show).

const DIR = path.join(STORAGE_DIR, "exports", "dk");
type Stored = { erpOrderId: string; receivedAt: string; order: DkErpOrder };

async function all(): Promise<Stored[]> {
  await mkdir(DIR, { recursive: true });
  const files = (await readdir(DIR)).filter((f) => f.endsWith(".json")).sort();
  return Promise.all(files.map(async (f) => JSON.parse(await readFile(path.join(DIR, f), "utf8")) as Stored));
}

export const fakeDkErpRouter = Router();

// Down switch for demos and API tests: PUT /simulated/erp-dk/status { down } wins over SIMULATED_ERP_DK_DOWN
// until the server restarts, so the ERP can go down and come back without restarting the API.
let downSwitch: boolean | null = null;
const isDown = () => downSwitch ?? process.env.SIMULATED_ERP_DK_DOWN === "1";

fakeDkErpRouter.put("/status", (req, res) => {
  downSwitch = parse(z.object({ down: z.boolean() }), req.body).down;
  res.json({ down: isDown() });
});

fakeDkErpRouter.get("/status", (_req, res) => {
  res.json({ down: isDown() });
});

/** Receive one order. Same externalRef again -> 200 with the id it already has (safe retry). */
fakeDkErpRouter.post("/orders", async (req, res) => {
  if (isDown()) {
    res.status(503).json({ error: "ERP Denmark is down (simulated)" });
    return;
  }
  const parsed = DkErpOrder.safeParse(req.body);
  if (!parsed.success) {
    res.status(422).json({ error: "Invalid order", issues: parsed.error.issues });
    return;
  }
  const existing = (await all()).find((s) => s.order.externalRef === parsed.data.externalRef);
  if (existing) {
    res.status(200).json({ erpOrderId: existing.erpOrderId, receivedAt: existing.receivedAt, duplicate: true });
    return;
  }
  const erpOrderId = `DK-ERP-${String((await all()).length + 1).padStart(6, "0")}`;
  const stored: Stored = { erpOrderId, receivedAt: new Date().toISOString(), order: parsed.data };
  await writeFile(path.join(DIR, `${erpOrderId}.json`), JSON.stringify(stored, null, 2), "utf8");
  res.status(201).json({ erpOrderId, receivedAt: stored.receivedAt, duplicate: false });
});

/** What the ERP has received, newest first (for the demo and for testing). */
fakeDkErpRouter.get("/orders", async (_req, res) => {
  res.json((await all()).reverse());
});
