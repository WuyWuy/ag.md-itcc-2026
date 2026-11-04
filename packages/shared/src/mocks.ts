import type { CountryConfig, DraftOrder, Order, OrderSummary } from "./schemas/domain";
import type { ScanResponse } from "./schemas/api";

// Fake data for building screens before the API exists. All products, people and orders are invented.
// Story: Erik (site manager, Stockholm) texts "20 säckar cement" -> AI draft -> Anna reviews.

export const mockDraftOrder: DraftOrder = {
  channel: "IMAGE",
  customerRef: "Erik — Byggfirma Exempel AB",
  deliveryDate: "2026-11-12",
  deliveryAddress: null,
  deliveryTimeFrom: null,
  deliveryTimeTo: null,
  flags: ["MISSING_DELIVERY_ADDRESS"],
  ai: {
    promptVersion: "cp1-extract@v0-mock",
    model: "mock",
    latencyMs: 0,
    inputHash: "mock",
    replayed: false,
  },
  lines: [
    {
      lineNo: 1,
      rawText: "20 säckar cement",
      description: "cement",
      qty: 20,
      unit: "säck",
      illegible: false,
      candidates: [
        { sku: "CEM-25", nameSv: "Cement 25 kg", score: 0.92 },
        { sku: "CEM-SNABB-25", nameSv: "Snabbcement 25 kg", score: 0.61 },
      ],
      matchedSku: "CEM-25",
      flags: [],
    },
    {
      lineNo: 2,
      rawText: "skruv 4,2x55 2 pkt",
      description: "screws 4.2x55",
      qty: 2,
      unit: "förp",
      illegible: false,
      candidates: [
        { sku: "SKR-42-55-200", nameSv: "Träskruv 4,2x55 200 st", score: 0.74 },
        { sku: "SKR-42-55-500", nameSv: "Träskruv 4,2x55 500 st", score: 0.72 },
      ],
      matchedSku: null,
      flags: ["AMBIGUOUS_MATCH"],
    },
  ],
};

const now = "2026-11-03T08:30:00.000Z";

export const mockOrder: Order = {
  id: "ord_mock_1",
  country: "SE",
  depot: "Stockholm Nord",
  channel: "IMAGE",
  status: "PICKING",
  customerRef: "Erik — Byggfirma Exempel AB",
  deliveryDate: "2026-11-12",
  deliveryTimeFrom: "07:00",
  deliveryTimeTo: "09:00",
  deliveryAddress: "Exempelgatan 1, Stockholm",
  sourceFileUrl: null,
  source: { kind: "photo", from: "Erik", sentAt: "2026-11-03T06:41:00.000Z", url: "/files/mock-note.jpg", fileName: "note.jpg" },
  ai: { promptVersion: "cp1-extract@v0-mock", model: "mock", latencyMs: 0, inputHash: "mock", replayed: false },
  rejectReason: null,
  flags: [],
  createdAt: now,
  updatedAt: now,
  lines: [
    {
      id: "line_mock_1",
      lineNo: 1,
      rawText: "20 säckar cement",
      product: {
        id: "prod_cem25",
        sku: "CEM-25",
        ean: "7310000000010", // same as CEM-25 in catalog-se.ts
        nameSv: "Cement 25 kg",
        unit: "säck",
        barcoded: true,
        aliases: ["cement", "portlandcement", "bascement"],
      },
      qty: 20,
      unit: "säck",
      flags: [],
      needsReview: false,
      aiValue: {
        description: "cement",
        candidates: [{ sku: "CEM-25", nameSv: "Cement 25 kg", score: 0.92 }],
        matchedSku: "CEM-25",
      },
      humanValue: null,
      pickedQty: 18,
    },
  ],
};

export const mockOrderSummaries: OrderSummary[] = [
  {
    id: "ord_mock_1",
    country: "SE",
    depot: "Stockholm Nord",
    channel: "IMAGE",
    status: "DRAFT",
    customerRef: "Erik — Byggfirma Exempel AB",
    deliveryDate: "2026-11-12",
    deliveryTimeFrom: "07:00",
    deliveryTimeTo: "09:00",
    source: { kind: "photo", from: "Erik", sentAt: "2026-11-03T06:41:00.000Z", url: "/files/mock-note.jpg", fileName: "note.jpg" },
    flags: ["MISSING_DELIVERY_ADDRESS"],
    createdAt: now,
    lineCount: 2,
    needsReviewCount: 1,
  },
];

export const mockScanResponse: ScanResponse = {
  result: "OK",
  message: "Cement 25 kg: 18/20",
  line: mockOrder.lines[0] ?? null,
  progress: { picked: 18, ordered: 20 },
};

export const mockCountryConfigs: CountryConfig[] = [
  { country: "SE", enabledCheckpoints: ["CP1", "CP2", "CP3"], connector: "ERP_SE_FILE", aiEnabled: true },
  { country: "DK", enabledCheckpoints: ["CP1"], connector: "ERP_DK_API", aiEnabled: true },
  { country: "NO", enabledCheckpoints: ["CP2"], connector: "NONE", aiEnabled: false },
];
