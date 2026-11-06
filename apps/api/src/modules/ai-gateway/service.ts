import { createHash } from "node:crypto";
import path from "node:path";
import { extractOrder, type ExtractInput } from "@agmd/ai";
import type { Country, DraftOrder } from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/http";
import { STORAGE_DIR } from "../../lib/storage";
import { toProduct } from "../orders/mapper";

// The ONLY place the API calls the model (through packages/ai). Config comes from apps/api/.env:
// AI_API_KEY (falls back to GEMINI_API_KEY), AI_BASE_URL, AI_MODEL. Same input + model + prompt version
// is served from the replay cache (storage/ai-cache), labelled replayed: true. Decision: D-010.

const CACHE_DIR = path.join(STORAGE_DIR, "ai-cache");
// Slowest real order so far: 23 s. A hung model reaches manual entry after two of these (D-026).
const DEFAULT_TIMEOUT_MS = 25_000;

// The model resolves "fredag" / "i morgon" from the time the order arrived, in the depot's own time zone.
const TZ: Record<Country, string> = { SE: "Europe/Stockholm", DK: "Europe/Copenhagen", NO: "Europe/Oslo" };

/** "2026-11-04T08:15" in the depot's local time. */
export function localReceivedAt(country: Country, now = new Date()) {
  const s = new Intl.DateTimeFormat("sv-SE", {
    timeZone: TZ[country],
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);
  return s.replace(" ", "T");
}

const unavailable = (message: string) => new HttpError(503, "AI_UNAVAILABLE", message);

/**
 * Reads one order with the CP1 pipeline and returns the draft. Failures become 503 AI_UNAVAILABLE
 * (the UI then offers manual entry) and are recorded as a failed AiRun so the KPI can count them.
 */
export async function readOrder(input: ExtractInput, ctx: { country: Country; depot: string }): Promise<DraftOrder> {
  const apiKey = process.env.AI_API_KEY || process.env.GEMINI_API_KEY;
  if (!apiKey) throw unavailable("AI is not configured on the server (AI_API_KEY missing in apps/api/.env)");

  const catalog = (await prisma.product.findMany({ orderBy: { sku: "asc" } })).map(toProduct);
  const t0 = Date.now();
  try {
    return await extractOrder(input, {
      catalog,
      apiKey,
      baseUrl: process.env.AI_BASE_URL || undefined,
      model: process.env.AI_MODEL || undefined,
      timeoutMs: Number(process.env.AI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS,
      receivedAt: localReceivedAt(ctx.country),
      depot: `${ctx.country}-${ctx.depot}`,
      cacheDir: CACHE_DIR,
    });
  } catch (err) {
    const e = err as Error;
    await prisma.aiRun.create({
      data: {
        promptVersion: "cp1",
        model: process.env.AI_MODEL || "default",
        inputHash: createHash("sha256").update(input.kind === "image" ? input.bytes : input.text).digest("hex"),
        latencyMs: Date.now() - t0,
        valid: false,
        error: `${e.name}: ${e.message}`.slice(0, 500),
      },
    });
    console.error("[ai-gateway]", e.name, e.message);
    if (/HTTP 401|invalid_api_key/.test(e.message)) {
      throw unavailable("The model server rejected the AI key. Check AI_API_KEY and AI_BASE_URL in apps/api/.env.");
    }
    throw unavailable(
      e.name === "AI_UNAVAILABLE"
        ? "The AI could not read this order right now. Try again, or enter it manually."
        : `The AI answer could not be used (${e.name}). Enter the order manually.`,
    );
  }
}
