import type { DraftOrder, Product } from "@agmd/shared";

// CONTRACT ONLY (T02). Quang implements this in T06; the API (Huy, T11) calls it.

export type ExtractInput =
  | { kind: "image"; bytes: Buffer; mimeType: "image/jpeg" | "image/png" | "image/webp" }
  | { kind: "text"; text: string };

export interface ExtractOptions {
  /** Catalog to match against (the API passes it in; packages/ai never touches the database). */
  catalog: Product[];
  /** Read from process.env.GEMINI_API_KEY by the caller, never hard-coded. */
  apiKey: string;
}

/**
 * Reads a customer order and returns a DraftOrder that MUST pass DraftOrder.parse() from @agmd/shared.
 * Throws an Error with name "AI_UNAVAILABLE" when Gemini fails after one retry.
 */
export type ExtractOrder = (input: ExtractInput, options: ExtractOptions) => Promise<DraftOrder>;

export const extractOrder: ExtractOrder = async () => {
  throw new Error("extractOrder not implemented yet (T06)");
};
