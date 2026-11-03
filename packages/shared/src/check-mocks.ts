// Run: npm run check:mocks -w @agmd/shared
// Proves the mock data really matches the schemas (so the frontend is built on correct shapes).
import {
  CountryConfig,
  DraftOrder,
  ListOrdersResponse,
  Order,
  Product,
  ScanResponse,
  catalogSe,
  isValidEan13,
  mockCountryConfigs,
  mockDraftOrder,
  mockOrder,
  mockOrderSummaries,
  mockScanResponse,
} from "./index";

// Catalog rules: unique SKU/EAN, valid EAN-13, barcoded <=> has EAN, and every SKU the mocks use exists.
function checkCatalog() {
  const skus = new Set<string>();
  const eans = new Set<string>();
  for (const p of catalogSe) {
    Product.omit({ id: true }).parse(p);
    if (skus.has(p.sku)) throw new Error(`duplicate sku ${p.sku}`);
    skus.add(p.sku);
    if (p.barcoded !== (p.ean !== null)) throw new Error(`${p.sku}: barcoded must match ean != null`);
    if (p.ean !== null) {
      if (!isValidEan13(p.ean)) throw new Error(`${p.sku}: invalid EAN-13 ${p.ean}`);
      if (eans.has(p.ean)) throw new Error(`duplicate ean ${p.ean}`);
      eans.add(p.ean);
    }
  }
  const mockSkus = [
    ...mockDraftOrder.lines.flatMap((l) => l.candidates.map((c) => c.sku)),
    ...mockOrder.lines.flatMap((l) => (l.product ? [l.product.sku] : [])),
  ];
  for (const sku of mockSkus) if (!skus.has(sku)) throw new Error(`mock uses sku ${sku} not in catalogSe`);
  for (const l of mockOrder.lines) {
    const p = l.product && catalogSe.find((c) => c.sku === l.product!.sku);
    if (p && p.ean !== l.product!.ean) throw new Error(`mock ${p.sku} ean differs from catalogSe`);
  }
}

const checks = [
  ["DraftOrder", () => DraftOrder.parse(mockDraftOrder)],
  ["Order", () => Order.parse(mockOrder)],
  ["OrderSummary[]", () => ListOrdersResponse.parse(mockOrderSummaries)],
  ["ScanResponse", () => ScanResponse.parse(mockScanResponse)],
  ["CountryConfig[]", () => mockCountryConfigs.forEach((c) => CountryConfig.parse(c))],
  [`catalogSe (${catalogSe.length} products)`, checkCatalog],
] as const;

let failed = 0;
for (const [name, run] of checks) {
  try {
    run();
    console.log(`OK   ${name}`);
  } catch (err) {
    failed++;
    console.error(`FAIL ${name}`, err);
  }
}
process.exit(failed ? 1 : 0);
