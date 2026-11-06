// Runs the real API on its own temporary database and storage folder, both removed afterwards, so dev data is not touched.
import "dotenv/config";
import { execSync, spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

export type TempApi = { url: string; storageDir: string };

export async function withTempApi(
  options: { dbName: string; port: string; env: Record<string, string> },
  run: (api: TempApi) => Promise<void>,
) {
  const { dbName, port } = options;
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) throw new Error("DATABASE_URL is missing. Copy apps/api/.env.example to apps/api/.env first.");
  const dbUrl = new URL(devUrl);
  dbUrl.pathname = `/${dbName}`;
  const storageDir = await mkdtemp(path.join(tmpdir(), "agmd-test-storage-"));
  const env = { ...process.env, ...options.env, DATABASE_URL: dbUrl.toString(), PORT: port, STORAGE_DIR: storageDir };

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
  const dropDb = () => admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${dbName}" WITH (FORCE)`);

  await dropDb();
  await admin.$executeRawUnsafe(`CREATE DATABASE "${dbName}"`);
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });

  // The API logs expected failures (a test that makes the model fail), so its log is shown only when a test fails.
  const log: string[] = [];
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { env, stdio: ["ignore", "ignore", "pipe"] });
  server.stderr.on("data", (chunk) => log.push(String(chunk)));
  try {
    for (let i = 0; ; i++) {
      const up = await fetch(`http://localhost:${port}/health`).then((r) => r.ok, () => false);
      if (up) break;
      if (i >= 60) throw new Error(`The API did not start on port ${port}`);
      await sleep(500);
    }
    await run({ url: `http://localhost:${port}`, storageDir });
  } catch (err) {
    if (log.length) console.error(`\n--- API log ---\n${log.join("")}`);
    throw err;
  } finally {
    server.kill();
    await sleep(300);
    await dropDb().catch((err) => console.error(`Could not drop ${dbName}:`, err));
    await admin.$disconnect();
    await rm(storageDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}
