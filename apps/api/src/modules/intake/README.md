# module: intake

- Owner: Huy
- Task: T08/T11
- Purpose: Endpoints /api/intake/* — receives image/text/structured orders, calls packages/ai, saves DRAFT order.

- Code: `router.ts` — `POST /api/intake/structured` done (T08). Image and text intake (AI): T11.
- Country without CP1 (NO): a complete order is approved automatically; an order with unpickable lines stays DRAFT.
