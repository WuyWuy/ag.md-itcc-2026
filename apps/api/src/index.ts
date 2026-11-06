import "dotenv/config";
import express from "express";
import cors from "cors";
import { API_VERSION } from "@agmd/shared";
import { prisma } from "./lib/prisma";
import { errorHandler } from "./lib/http";
import { intakeRouter } from "./modules/intake/router";
import { ordersRouter } from "./modules/orders/router";
import { productsRouter } from "./modules/products/router";
import { pickingRouter } from "./modules/picking/router";
import { loadingRouter } from "./modules/loading/router";
import { countryConfigRouter } from "./modules/country-config/router";
import { kpiRouter } from "./modules/kpi/router";
import { fakeDkErpRouter } from "./modules/connectors/erp-dk-api/fake-erp";
import { FILES_URL_PREFIX, STORAGE_DIR } from "./lib/storage";

const app = express();
app.use(cors());
app.use(express.json({ limit: "2mb" }));

// Smoke test for T01: proves the API runs, imports @agmd/shared, and reaches Postgres.
app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: "up", apiVersion: API_VERSION });
  } catch (err) {
    res.status(503).json({ ok: false, db: "down", error: String(err) });
  }
});

// Module routers are mounted here as they are built (T08+).
app.use("/api/intake", intakeRouter);
app.use("/api/orders", ordersRouter);
app.use("/api/orders", pickingRouter); // CP2: /:id/picking/start, /:id/scans, /:id/picking/close
app.use("/api/orders", loadingRouter); // CP3: /:id/loading/photo
app.use("/api/country-config", countryConfigRouter);
app.use("/api/kpi", kpiRouter);

// SIMULATED Danish ERP (stands in for the customer's system; the DK connector calls it over HTTP).
app.use("/simulated/erp-dk", fakeDkErpRouter);
app.use("/api/products", productsRouter);

// Stored uploads (blurred pallet photos, ...). Read-only; files never leave this laptop (MVP runs locally).
app.use(FILES_URL_PREFIX, express.static(STORAGE_DIR, { index: false, dotfiles: "deny" }));

// Unknown /api route -> contract error shape instead of Express's HTML page.
app.use("/api", (req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: `No endpoint ${req.method} ${req.originalUrl} (not built yet?)` } });
});

app.use(errorHandler); // keep last

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}  (try /health)`);
});
