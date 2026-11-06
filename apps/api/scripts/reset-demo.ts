// Puts the local database and storage back to the demo starting point. Run from repo root: npm run demo:reset
// DELETES every order, scan, photo, audit event and AI run, not only the demo ones. Keeps storage/ai-cache,
// the replay cache that lets the demo run without the model (D-010). Then loads the catalog, default country
// configs and 7 demo orders with the normal seeds. Refuses any database that is not on this machine.
import "dotenv/config";
import { execSync } from "node:child_process";
import { rm } from "node:fs/promises";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import { catalogSe } from "@agmd/shared";
import { STORAGE_DIR } from "../src/lib/storage";

const API_DIR = fileURLToPath(new URL("..", import.meta.url));
const RUNTIME_FOLDERS = ["exports", "intake", "loading"]; // everything the app writes, except ai-cache
const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

const run = (command: string) => execSync(command, { cwd: API_DIR, stdio: "inherit" });

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is missing. Copy apps/api/.env.example to apps/api/.env first.");
  const { hostname } = new URL(url);
  if (!LOCAL_HOSTS.includes(hostname)) throw new Error(`Refusing to reset a database that is not local (host: ${hostname}).`);

  const prisma = new PrismaClient();
  try {
    // Postgres may still be starting if the container was only just brought up.
    for (let i = 0; ; i++) {
      try {
        await prisma.$queryRaw`SELECT 1`;
        break;
      } catch (err) {
        if (i >= 30) throw err;
        await sleep(1000);
      }
    }
    run("npx prisma migrate deploy");

    // Deleting an order also deletes its lines, scans, overrides, photos and audit events (schema.prisma).
    // Country configs go too: the seed only creates missing rows, so this brings back the defaults.
    await prisma.$transaction([
      prisma.order.deleteMany(),
      prisma.auditEvent.deleteMany(),
      prisma.aiRun.deleteMany(),
      prisma.countryConfig.deleteMany(),
      prisma.product.deleteMany({ where: { sku: { notIn: catalogSe.map((p) => p.sku) } } }),
    ]);
  } finally {
    await prisma.$disconnect();
  }

  for (const folder of RUNTIME_FOLDERS) {
    await rm(path.join(STORAGE_DIR, folder), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }

  run("npx tsx prisma/seed.ts");
  run("npx tsx prisma/seed-demo.ts");
  console.log("\nDemo reset done. Reload the web app in the browser to see it.");
}

main().catch((err) => {
  console.error("\nFAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
