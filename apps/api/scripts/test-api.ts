// API tests: npm run test:api from the repo root. Add a word to run only matching files: npm run test:api -- picking
// Starts a fake model server and the real API on a temporary database, then runs test/*.test.ts against them.
import { spawn } from "node:child_process";
import { readdir } from "node:fs/promises";
import path from "node:path";
import { startFakeModel } from "../test/fake-model";
import { withTempApi } from "./temp-api";

const MODEL_PORT = 4096;
const API_PORT = "4097";

async function main() {
  const filter = process.argv[2];
  const files = (await readdir("test"))
    .filter((f) => f.endsWith(".test.ts") && (!filter || f.includes(filter)))
    .map((f) => path.join("test", f));
  if (files.length === 0) throw new Error(`No test file matches "${filter}"`);

  const model = await startFakeModel(MODEL_PORT);
  try {
    await withTempApi(
      {
        dbName: "agmd_api_test",
        port: API_PORT,
        env: { AI_API_KEY: "fake-key", GEMINI_API_KEY: "", AI_BASE_URL: `${model.url}/v1`, AI_MODEL: "fake-model", AI_TIMEOUT_MS: "2000", SIMULATED_ERP_DK_DOWN: "0", ERP_DK_API_URL: `http://localhost:${API_PORT}/simulated/erp-dk` },
      },
      async (api) => {
        // One file at a time: the tests share one database, and some change a country's settings.
        const tests = spawn(process.execPath, ["--import", "tsx", "--test", "--test-concurrency=1", ...files], {
          env: { ...process.env, API_URL: api.url, MODEL_URL: model.url, STORAGE_DIR: api.storageDir },
          stdio: "inherit",
        });
        const code = await new Promise<number | null>((resolve) => tests.on("close", resolve));
        if (code !== 0) throw new Error("API tests failed");
      },
    );
    console.log("\nPASSED: API tests.");
  } finally {
    await model.close();
  }
}

main().catch((err) => {
  console.error("\nFAILED:", err instanceof Error ? err.message : err);
  process.exit(1);
});
