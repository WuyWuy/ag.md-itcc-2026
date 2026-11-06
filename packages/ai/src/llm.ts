import { z } from "zod";

// Minimal client for any OpenAI-compatible /chat/completions endpoint (gateway, Google AI Studio, ...).
// Gateways may ignore response_format, so the JSON schema is also written into the prompt and every
// answer is validated with Zod. One retry, then AI_UNAVAILABLE (the API falls back to manual entry).

export interface LlmConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  /** Limit for one model call. Default: 45 s. */
  timeoutMs?: number;
}

export type UserPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export const DEFAULT_BASE_URL = "https://trammay.xyz/v1";
export const DEFAULT_MODEL = "ag/gemini-3.8-flash-low";

const DEFAULT_TIMEOUT_MS = 45_000;

export function aiUnavailable(message: string, cause?: unknown): Error {
  const err = new Error(message, { cause });
  err.name = "AI_UNAVAILABLE";
  return err;
}

function jsonSchemaOf(schema: z.ZodType): Record<string, unknown> {
  const { $schema: _omit, ...rest } = z.toJSONSchema(schema) as Record<string, unknown>;
  return rest;
}

function stripFences(text: string): string {
  return text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, "");
}

async function post(cfg: LlmConfig, body: unknown): Promise<Response> {
  return fetch(`${cfg.baseUrl.replace(/\/$/, "")}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(cfg.timeoutMs ?? DEFAULT_TIMEOUT_MS),
  });
}

async function attempt<S extends z.ZodType>(
  cfg: LlmConfig,
  system: string,
  user: UserPart[],
  schema: S,
  name: string,
): Promise<z.infer<S>> {
  const schemaJson = jsonSchemaOf(schema);
  const fullSystem = `${system}\n\nOutput must match exactly this JSON schema (same field names, no extra text):\n${JSON.stringify(schemaJson)}`;
  const base = {
    model: cfg.model,
    temperature: 0,
    messages: [
      { role: "system", content: fullSystem },
      { role: "user", content: user },
    ],
  };

  let res = await post(cfg, {
    ...base,
    response_format: { type: "json_schema", json_schema: { name, strict: true, schema: schemaJson } },
  });
  if (res.status === 400) res = await post(cfg, { ...base, response_format: { type: "json_object" } });

  const payload = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    error?: unknown;
  };
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(payload.error ?? payload).slice(0, 200)}`);

  const text = stripFences(payload.choices?.[0]?.message?.content ?? "");
  return schema.parse(JSON.parse(text));
}

/** Calls the model and returns Zod-validated data. Retries once, then throws AI_UNAVAILABLE. */
export async function chatJson<S extends z.ZodType>(
  cfg: LlmConfig,
  opts: { system: string; user: UserPart[]; schema: S; name: string },
): Promise<{ data: z.infer<S>; latencyMs: number }> {
  const t0 = Date.now();
  let lastError: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const data = await attempt(cfg, opts.system, opts.user, opts.schema, opts.name);
      return { data, latencyMs: Date.now() - t0 };
    } catch (e) {
      lastError = e;
      if (i === 0) await new Promise((r) => setTimeout(r, 600));
    }
  }
  throw aiUnavailable(`Model call "${opts.name}" failed after one retry: ${String(lastError).slice(0, 200)}`, lastError);
}
