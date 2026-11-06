# module: rules

- Owner: Huy
- Task: T08
- Purpose: Hard rules in plain code (no AI): SKU exists, unit matches, qty in range, delivery date present -> sets LineFlag/OrderFlag.

- Code: `service.ts` — `checkLine()` (UNKNOWN_SKU, UNIT_MISMATCH, MISSING_QTY, QTY_OUT_OF_RANGE), `checkOrder()` (MISSING_DELIVERY_DATE/ADDRESS), `normalizeUnit()` ("säckar" → "säck", "pkt" → "förp"). Quantity limit: `QTY_RANGE` (1–500).
- Tests: `service.test.ts` (`npm test` from repo root).
