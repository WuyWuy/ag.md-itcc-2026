// Run: npm run check:mocks -w @agmd/shared
// Proves the mock data really matches the schemas (so the frontend is built on correct shapes).
import {
  CountryConfig,
  DraftOrder,
  ListOrdersResponse,
  Order,
  ScanResponse,
  mockCountryConfigs,
  mockDraftOrder,
  mockOrder,
  mockOrderSummaries,
  mockScanResponse,
} from "./index";

const checks = [
  ["DraftOrder", () => DraftOrder.parse(mockDraftOrder)],
  ["Order", () => Order.parse(mockOrder)],
  ["OrderSummary[]", () => ListOrdersResponse.parse(mockOrderSummaries)],
  ["ScanResponse", () => ScanResponse.parse(mockScanResponse)],
  ["CountryConfig[]", () => mockCountryConfigs.forEach((c) => CountryConfig.parse(c))],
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
