# module: ai-gateway

- Owner: Huy (wiring) + Quang (packages/ai)
- Task: T11/T16
- Purpose: The ONLY place the API calls Gemini (through packages/ai). Cache by input hash, retry once, fall back to manual entry / labelled replay.

Put this module's code here (e.g. `router.ts`, `service.ts`, `*.test.ts`). Delete this README's placeholder line once real code exists.
