// Shared by the scripts/*-check.ts files: runs the real API on its own temporary database, which is dropped
// afterwards, so dev data is not touched.
import "dotenv/config";
import { execSync, spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";

export type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export function apiClient(port: string) {
  return async (method: string, url: string, body?: unknown): Promise<Res> => {
    const res = await fetch(`http://localhost:${port}${url}`, {
      method,
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: res.status, body: await res.json() };
  };
}

export async function withTempApi(
  options: { dbName: string; port: string; env: Record<string, string> },
  run: () => Promise<void>,
) {
  const { dbName, port } = options;
  const devUrl = process.env.DATABASE_URL;
  if (!devUrl) throw new Error("DATABASE_URL is missing. Copy apps/api/.env.example to apps/api/.env first.");
  const url = new URL(devUrl);
  url.pathname = `/${dbName}`;
  const env = { ...process.env, ...options.env, DATABASE_URL: url.toString(), PORT: port };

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
  const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { env, stdio: ["ignore", "ignore", "inherit"] });
  try {
    execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
    execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
    for (let i = 0; ; i++) {
      const up = await fetch(`http://localhost:${port}/health`).then((r) => r.ok, () => false);
      if (up) break;
      if (i >= 60) throw new Error(`The API did not start on port ${port}`);
      await sleep(500);
    }
    await run();
  } finally {
    server.kill();
    await sleep(300);
    await dropDb().catch((err) => console.error(`Could not drop ${dbName}:`, err));
    await admin.$disconnect();
  }
}
