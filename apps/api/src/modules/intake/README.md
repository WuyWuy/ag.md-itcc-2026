# module: intake

- Owner: Huy
- Task: T08/T11
- Purpose: Endpoints /api/intake/* — receives image/text/structured orders, calls packages/ai, saves DRAFT order.

- `router.ts`
  - `POST /api/intake/text` and `POST /api/intake/image`: the AI (via `ai-gateway`) drafts the order, `service.ts` saves it as DRAFT. AI orders are never approved automatically, whatever the country.
  - `POST /api/intake/structured`: webshop / EDI / manual, no AI. Country without CP1 (NO): a complete order is approved automatically; an order with unpickable lines stays DRAFT.
- Webshop and EDI JSON skip the AI. `npm run test:webshop` measures it: the API's model address points at a fake server that counts calls.
- Manual entry when the AI is off: the Inbox form (`apps/web/src/screens/ManualEntry.tsx`) posts to `/structured` with channel `MANUAL`. `npm run test:manual-entry` checks the whole path (D-020).
- `service.ts` — `saveAiDraft()`: one transaction for the order, its lines (`aiValue` = description + top-5 candidates + matched SKU), the `AiRun` and the `ORDER_CREATED` + `AI_EXTRACTED` audit events. The API's hard rules run again on top of the AI's flags.
- Order photos are stored in `apps/api/storage/intake/` (git-ignored) only after the AI read them, and served at `/files/intake/...`.
