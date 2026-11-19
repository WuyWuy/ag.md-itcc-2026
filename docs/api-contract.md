# API contract v0 (human-readable)

Source of truth: `packages/shared/src/schemas/api.ts`. If this table and the code disagree, the code wins — fix the table.
Base URL (local): `http://localhost:4000`. Every write request includes `actor: { name, role }`.
Errors always look like `{ "error": { "code": "...", "message": "...", "details"?: ... } }`.

| # | Method & path | Body / query (schema) | Success response | Main errors | CP |
|---|---|---|---|---|---|
| 1 | `GET /health` | — | `{ ok, db, apiVersion }` | 503 db down | — |
| 2 | `POST /api/intake/image` | multipart `file` (JPEG/PNG/WebP, max 10 MB) + `IntakeImageFields` (optional `from`) | 201 `Order` (DRAFT, AI draft; photo served at `sourceFileUrl`) | 400, 503 AI_UNAVAILABLE (model failed, key missing/rejected, or AI switched off for the country) | CP1 |
| 3 | `POST /api/intake/text` | `IntakeTextRequest` (optional `from`; `subject` = email) | 201 `Order` (DRAFT, AI draft) | 400, 503 AI_UNAVAILABLE (as above) | CP1 |
| 4 | `POST /api/intake/structured` | `IntakeStructuredRequest` (WEBSHOP/EDI/MANUAL, skips AI; optional `deliveryTimeFrom`/`deliveryTimeTo`) | 201 `Order` (DRAFT; APPROVED when the country has no CP1 and every line is pickable) | 400 | CP1 |
| 5 | `GET /api/orders` | `?country&status` | `OrderSummary[]` (incl. `source`, `flags`, `lineCount`, `needsReviewCount`) | — | — |
| 6 | `GET /api/orders/:id` | — | `Order` (incl. `source` message, latest `ai` run, `rejectReason`, `customer` from the country's CRM) | 404 | — |
| 7 | `PATCH /api/orders/:id/lines/:lineId` | `EditLineRequest` (`sku: null` = none of these products, `qty: null` = unknown) | `OrderLine` (`humanValue` = line after edit + `by`, `at`) | 400 unknown SKU, 404, 409 INVALID_TRANSITION (not DRAFT) | CP1 |
| 8 | `POST /api/orders/:id/approve` | `ApproveRequest` | `{ order, export: ErpExport{connector, simulated: true, reference, url, error} }`. Export runs after the approval commits: SE → CSV in `storage/exports/se/` (`url` opens it), DK → POST to the simulated ERP (`reference` = `DK-ERP-…`), NONE → nothing. ERP down → `error` set, order stays APPROVED | 409 INVALID_TRANSITION (also when a line has no product/qty: `details.lines[]`, and when a flag is still open: `details.lines[]`, `details.orderFlags[]`) | CP1 |
| 8b | `POST /api/orders/:id/export` | `RetryExportRequest` | `ErpExport` (same shape as in 8). Sends the order to its country's ERP again; audited as `ERP_EXPORTED` or `ERP_EXPORT_FAILED` with `payload.retry: true`. Still down → 200 with `error` set | 404, 409 INVALID_TRANSITION (DRAFT or REJECTED), 409 NOTHING_TO_RETRY (the last export did not fail, or there was none) | CP1 |
| 9 | `POST /api/orders/:id/reject` | `RejectRequest` | `Order` | 409 | CP1 |
| 10 | `POST /api/orders/:id/picking/start` | `StartPickingRequest` | `Order` (PICKING) | 409 INVALID_TRANSITION, CHECKPOINT_DISABLED | CP2 |
| 11 | `POST /api/orders/:id/scans` | `ScanRequest` | `ScanResponse` (OK / WRONG_ITEM / DUPLICATE / OVER — all 200; only OK counts). First scan of an APPROVED order starts picking | 400, 409 INVALID_TRANSITION (not APPROVED/PICKING), CHECKPOINT_DISABLED (also for an order already PICKING, D-031) | CP2 |
| 12 | `POST /api/orders/:id/picking/close` | `ClosePickingRequest` (optional `override.reason`) | `Order` (PICKED) | 400 blank reason, 409 INCOMPLETE_ORDER `details.missing[{lineId, lineNo, picked, ordered}]` (audited as CLOSE_BLOCKED), 409 INVALID_TRANSITION, 409 CHECKPOINT_DISABLED (nothing audited, D-031) | CP2 |
| 13 | `POST /api/orders/:id/loading/photo` | multipart `file` (already blurred) + `LoadingPhotoFields` | 201 `LoadingPhoto` (`url` = `/files/loading/…`); order → LOADED | 400 faces not blurred / not JPEG-PNG-WebP / > 5 MB, 409 INVALID_TRANSITION (not PICKED, audited as LOAD_BLOCKED; or already LOADED), CHECKPOINT_DISABLED | CP3 |
| 14 | `GET /api/orders/:id/timeline` | — | `AuditEvent[]` | 404 | all |
| 15 | `GET /api/kpi` | `?country` | `Kpi` (what each count means: D-019, `apps/api/src/modules/kpi/README.md`) | 400 unknown country | all |
| 16 | `GET /api/products` | `?q` | `Product[]` (max 20) | — | — |
| 17 | `GET /api/country-config` | — | `CountryConfig[]` (always SE, DK, NO; missing rows = roadmap defaults) | — | — |
| 18 | `PUT /api/country-config/:country` | `UpdateCountryConfigRequest` (`enabledCheckpoints` ≥ 1, duplicates ignored) | `CountryConfig`; audited as `COUNTRY_CONFIG_CHANGED` | 400 | — |
| 19 | `PATCH /api/orders/:id` | `EditOrderRequest` (customerRef / deliveryDate / deliveryTimeFrom / deliveryTimeTo / deliveryAddress, `null` clears) | `Order` (order flags re-checked) | 400 (also when the window's start is not before its end), 404, 409 INVALID_TRANSITION (not DRAFT) | CP1 |
| 20 | `POST /api/orders/:id/complaints` | `LogComplaintRequest` (`via` PHONE / EMAIL / SMS / IN_PERSON, `text` 5–2000 characters) | 201 `AuditEvent` of type `COMPLAINT_RECEIVED` (`checkpoint: null`, payload `{ via, text }`), shown on the order's Timeline. Any order status (D-030) | 400, 404 | — |

Simulated ERP Denmark (not part of the product, stands in for the customer's system): `POST /simulated/erp-dk/orders` (called by the DK connector) and `GET /simulated/erp-dk/orders` (what it received). Set `SIMULATED_ERP_DK_DOWN=1` in `apps/api/.env` to make it answer 503. `PUT /simulated/erp-dk/status` with `{ "down": true | false }` switches it while the API runs (wins over the env value until a restart), and `GET /simulated/erp-dk/status` reads it.

Customer from the CRM (D-029): `Order.customer` and `OrderSummary.customer` are looked up each time the order is read and never stored. `null` = the country has no CRM connected (DK, NO). In Sweden it is a `CustomerLookup` from the simulated Salesforce (or the customer list CSV while Salesforce is not ready): `customer` is `{ name, company, sites[] }` or `null` for "Unknown customer", and `site` is the site this order goes to when the order makes it clear. E-mail and phone are used for the lookup and never returned. See `apps/api/src/modules/connectors/crm-salesforce-fake/README.md`.

Status flow: `DRAFT → APPROVED → PICKING → PICKED → LOADED` (+ `DRAFT → REJECTED`). See `packages/shared/src/state-machine.ts`.

Delivery window: `deliveryTimeFrom` / `deliveryTimeTo` are optional `"HH:mm"` strings in the depot's own time zone (no date, no zone, so they never shift). Both null = any time; only `to` = "before 09:00"; only `from` = "after 13:00". Not required, so no flag when missing.
