// CLI for T06: run the CP1 pipeline without the backend.
//   npx tsx src/cli.ts <file...>        files: .jpg/.jpeg/.png/.webp (image) or .txt (text)
//   npx tsx src/cli.ts --dir spikes-inputs
//   add --json to print the full DraftOrder; --no-cache to skip the replay cache
// Env: AI_API_KEY (or GEMINI_API_KEY), AI_BASE_URL, AI_MODEL, AI_RECEIVED_AT (e.g. 2026-11-03T08:15).
// Self-made orders ONLY (the model provider sees what you send).
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { extractOrder, type ExtractInput } from "./index";
import { catalogSe, type Product } from "@agmd/shared";

const catalog: Product[] = catalogSe.map((c) => ({ id: c.sku, ...c }));

// Load packages/ai/.env if it exists (values already set in the shell win).
try {
  process.loadEnvFile(resolve(import.meta.dirname, "../.env"));
} catch {
  /* no .env: rely on the shell environment */
}

const MIME: Record<string, "image/jpeg" | "image/png" | "image/webp"> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const args = process.argv.slice(2);
const asJson = args.includes("--json");
const useCache = !args.includes("--no-cache");
const dirIdx = args.indexOf("--dir");
const paths = dirIdx >= 0
  ? readdirSync(resolve(args[dirIdx + 1] ?? "."))
      .filter((f) => f.endsWith(".txt") || MIME[extname(f).toLowerCase()])
      .map((f) => join(resolve(args[dirIdx + 1] ?? "."), f))
  : args.filter((a) => !a.startsWith("--"));

const apiKey = process.env.AI_API_KEY ?? process.env.GEMINI_API_KEY;
if (!apiKey) throw new Error("Set AI_API_KEY (or GEMINI_API_KEY) in your environment. Never commit it.");
if (paths.length === 0) throw new Error("Give at least one file, or --dir <folder>.");

for (const path of paths) {
  const ext = extname(path).toLowerCase();
  const input: ExtractInput = ext === ".txt"
    ? { kind: "text", text: readFileSync(path, "utf8") }
    : { kind: "image", bytes: readFileSync(path), mimeType: MIME[ext] ?? "image/jpeg" };

  console.log(`\n=== ${path}`);
  try {
    const draft = await extractOrder(input, {
      catalog,
      apiKey,
      baseUrl: process.env.AI_BASE_URL,
      model: process.env.AI_MODEL,
      receivedAt: process.env.AI_RECEIVED_AT,
      cacheDir: useCache ? resolve(import.meta.dirname, "../.cache") : undefined,
    });
    if (asJson) {
      console.log(JSON.stringify(draft, null, 2));
      continue;
    }
    console.log(`customer: ${draft.customerRef ?? "-"} | date: ${draft.deliveryDate ?? "-"} | address: ${draft.deliveryAddress ?? "-"} | time: ${draft.deliveryTimeFrom ?? ""}-${draft.deliveryTimeTo ?? ""}`);
    console.log(`order flags: ${draft.flags.join(", ") || "none"}`);
    for (const l of draft.lines) {
      const match = l.matchedSku ?? "UNCLEAR";
      const review = l.flags.length ? `  REVIEW [${l.flags.join(", ")}]` : "";
      console.log(`  ${l.lineNo}. "${l.rawText}" -> qty ${l.qty ?? "?"} ${l.unit ?? ""} => ${match}${review}`);
    }
    if (draft.lines.length === 0) console.log("  (no order lines found)");
    console.log(`ai: ${draft.ai?.model} ${draft.ai?.promptVersion} ${draft.ai?.latencyMs} ms${draft.ai?.replayed ? " (replayed from cache)" : ""}`);
  } catch (e) {
    console.log(`FAILED: ${(e as Error).name}: ${(e as Error).message}`);
  }
}
