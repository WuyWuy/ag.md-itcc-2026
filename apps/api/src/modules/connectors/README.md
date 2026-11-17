# connectors

One thin connector per country (V1 slide 6). Both are SIMULATED in the MVP and must be labelled so on screen.
Which connector runs comes from the country config. Entry point: `exportOrder()` in `index.ts`, called after approve. Decision: D-015.

- `erp-se-file/`: SIMULATED ERP Sweden. Writes a semicolon CSV (UTF-8 BOM) to `apps/api/storage/exports/se/`, served at `/files/exports/se/<file>`.
- `erp-dk-api/`: SIMULATED ERP Denmark. POSTs JSON over HTTP to `ERP_DK_API_URL` (default: the fake ERP in this server, `/simulated/erp-dk`). The fake ERP (`fake-erp.ts`) stores what it receives in `apps/api/storage/exports/dk/`; `GET /simulated/erp-dk/orders` lists it. `SIMULATED_ERP_DK_DOWN=1` makes it answer 503.
- `crm-salesforce-fake/`: SIMULATED Salesforce (Sweden's CRM), READ ONLY. Looks up who sent an order (name, company, building site, delivery address) each time the order is read, through `customerFor()` in `crm.ts`; a country without a CRM gets `customer: null`. Falls back to a customer list CSV when Salesforce is not ready. See its README. Decision: D-029.
- Tests: `connectors.test.ts`, `crm.test.ts`.
