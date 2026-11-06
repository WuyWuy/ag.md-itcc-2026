import type { DraftOrder, Product } from "@agmd/shared";

// Contract fixed in T02. Implemented in ./extract.ts (T06). The API (Huy, T11) calls extractOrder.
// Quang added only OPTIONAL fields to ExtractOptions (backward compatible).

export type ExtractInput =
  | { kind: "image"; bytes: Buffer; mimeType: "image/jpeg" | "image/png" | "image/webp" }
  | { kind: "text"; text: string };

export interface ExtractOptions {
  /** Catalog to match against (the API passes it in; packages/ai never touches the database). */
  catalog: Product[];
  /** Read from the environment by the caller (AI_API_KEY, falls back to GEMINI_API_KEY), never hard-coded. */
  apiKey: string;
  /** OpenAI-compatible endpoint. Default: https://trammay.xyz/v1 (env AI_BASE_URL in the CLI). */
  baseUrl?: string;
  /** Model name. Default: ag/gemini-3.8-flash-low (env AI_MODEL in the CLI). */
  model?: string;
  /** Limit for one model call, in ms. A call that times out is retried once. Default: 45 000. */
  timeoutMs?: number;
  /** When the order was received (ISO). Used to resolve "fredag", "i morgon". Default: now. */
  receivedAt?: string;
  /** Depot code passed to the model for context, e.g. "SE-VST". */
  depot?: string;
  /** Folder for the replay cache (same input + model + prompt version -> no new model call). Off if omitted. */
  cacheDir?: string;
  /** Default true: a clearly winning fuzzy candidate is matched by code without asking the model. Set false to always ask (eval). */
  fastPath?: boolean;
}

/**
 * Reads a customer order and returns a DraftOrder that MUST pass DraftOrder.parse() from @agmd/shared.
 * Throws an Error with name "AI_UNAVAILABLE" when the model fails after one retry.
 */
export type ExtractOrder = (input: ExtractInput, options: ExtractOptions) => Promise<DraftOrder>;

export { extractOrder } from "./extract";
export { matchCandidates } from "./matching";
export { normalizeUnit } from "./rules";
