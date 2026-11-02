import "dotenv/config";
import express from "express";
import cors from "cors";
import { API_VERSION } from "@agmd/shared";
import { prisma } from "./lib/prisma";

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

// Module routers are mounted here as they are built (T08+), e.g.
// app.use("/api/orders", ordersRouter);

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}  (try /health)`);
});
