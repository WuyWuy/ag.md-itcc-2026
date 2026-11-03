# module: products

- Owner: Huy
- Task: T07 (Review screen support)
- Code: `router.ts` — `GET /api/products?q=` (endpoint 16): contains-search on SKU and name plus exact alias word, max 20. Fuzzy ranking for AI matching is T06 (`packages/ai`).
