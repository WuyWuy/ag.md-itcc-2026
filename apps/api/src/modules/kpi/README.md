# module: kpi

- Owner: Huy
- Task: T15
- Purpose: GET /api/kpi — errors blocked per checkpoint, orders by status, overrides. Optional `?country=SE|DK|NO`.
- Code: `router.ts`, `service.ts` (the queries), `logic.ts` (corrected-line counting, unit tested in `logic.test.ts`).

What each number counts (decision D-019):

| Field | Counts |
|---|---|
| `errorsBlockedByCheckpoint.CP1` | Lines a person really changed at review (each line once) + orders rejected |
| `errorsBlockedByCheckpoint.CP2` | `WRONG_ITEM`, `OVER` and `DUPLICATE` scans + orders with a blocked close (each order once) |
| `errorsBlockedByCheckpoint.CP3` | Orders that tried to attach a loading photo before they were ready (each order once) |
| `overrides` | Written decisions to close short (one per close, however many lines were short) |

Everything except `ordersByStatus` is read from audit and scan events. Demo seed orders have only `ORDER_CREATED`, so they add to `ordersByStatus` but not to the other counts.
