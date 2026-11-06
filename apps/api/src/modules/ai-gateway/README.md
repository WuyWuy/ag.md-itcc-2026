# module: ai-gateway

- Owner: Huy (wiring) + Quang (packages/ai)
- Task: T11/T16
- Purpose: The ONLY place the API calls the model (through `packages/ai`).

- `service.ts` — `readOrder(input, { country, depot })`:
  - Config from `apps/api/.env`: `AI_API_KEY` (falls back to `GEMINI_API_KEY`), `AI_BASE_URL`, `AI_MODEL`, `AI_TIMEOUT_MS` (default 25 s per call). The key must belong to the URL (gateway key + gateway URL, or Google key + Google URL), otherwise the model answers 401.
  - Passes the whole catalog from the database and the depot-local receive time (for "fredag", "i morgon").
  - Replay cache in `apps/api/storage/ai-cache/`: same input + model + prompt version + catalog = no new model call, `ai.replayed: true` (must be labelled on the UI).
  - Any failure (model down after one retry, bad answer, key missing or rejected) -> `503 AI_UNAVAILABLE` and a failed `AiRun` row (`valid: false`, `error`), so the UI can offer manual entry and the KPI can count failures.
