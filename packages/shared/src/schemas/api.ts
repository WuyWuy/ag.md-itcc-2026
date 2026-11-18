import { z } from "zod";
import { Checkpoint, ConnectorType, Country, OrderChannel, OrderStatus, ScanResult } from "../enums";
import {
  Actor,
  AuditEvent,
  CountryConfig,
  Kpi,
  LoadingPhoto,
  Order,
  OrderLine,
  OrderSummary,
  Product,
  TimeOfDay,
  isTimeWindow,
} from "./domain";

// =====================================================================
// API contract v0 — request bodies and responses for every endpoint.
// Frontend: build screens against these shapes (use mocks.ts until the API exists).
// Backend: validate every request body with the matching *Request schema.
// Changing a shape here = tell the team in the evening standup.
// =====================================================================

export const API_VERSION = "v0";

// ---------- Errors (every non-2xx response) ----------

export const ApiErrorCode = z.enum([
  "VALIDATION_ERROR", // 400 body failed Zod
  "NOT_FOUND", // 404
  "INVALID_TRANSITION", // 409 status change not allowed (see state-machine.ts)
  "INCOMPLETE_ORDER", // 409 close picking while lines are short and no override
  "CHECKPOINT_DISABLED", // 409 checkpoint is off for this country
  "NOTHING_TO_RETRY", // 409 retry export, but the order's last ERP export did not fail
  "AI_UNAVAILABLE", // 503 Gemini failed after retry -> UI offers manual entry
  "INTERNAL", // 500
]);
export type ApiErrorCode = z.infer<typeof ApiErrorCode>;

export const ApiError = z.object({
  error: z.object({
    code: ApiErrorCode,
    message: z.string(),
    details: z.unknown().optional(),
  }),
});
export type ApiError = z.infer<typeof ApiError>;

// ---------- CP1: intake ----------

/** POST /api/intake/image  (multipart/form-data: file=<image>, plus these text fields) */
export const IntakeImageFields = z.object({
  country: Country,
  depot: z.string().min(1),
  actor: z.string().min(1), // JSON-encoded Actor (multipart fields are strings)
  from: z.string().min(1).optional(), // sender, if known ("Unknown sender" otherwise)
});

/** POST /api/intake/text  — pasted message text */
export const IntakeTextRequest = z.object({
  country: Country,
  depot: z.string().min(1),
  text: z.string().min(1).max(5000),
  actor: Actor,
  from: z.string().min(1).optional(), // sender, if known ("Unknown sender" otherwise)
  subject: z.string().min(1).optional(), // set for an email: the order then shows as Email, not SMS
});
export type IntakeTextRequest = z.infer<typeof IntakeTextRequest>;

/** POST /api/intake/structured — webshop/EDI JSON or manual entry when AI is off. Skips AI. */
export const StructuredLineInput = z.object({
  sku: z.string().min(1),
  qty: z.number().int().positive(),
  rawText: z.string().optional(),
});
export const IntakeStructuredRequest = z.object({
  country: Country,
  depot: z.string().min(1),
  channel: OrderChannel.extract(["WEBSHOP", "EDI", "MANUAL"]),
  customerRef: z.string().nullable().default(null),
  deliveryDate: z.iso.date().nullable().default(null),
  deliveryTimeFrom: TimeOfDay.nullable().default(null),
  deliveryTimeTo: TimeOfDay.nullable().default(null),
  deliveryAddress: z.string().nullable().default(null),
  lines: z.array(StructuredLineInput).min(1),
  actor: Actor,
}).refine((b) => isTimeWindow(b.deliveryTimeFrom, b.deliveryTimeTo), {
  message: "deliveryTimeFrom must be before deliveryTimeTo",
});
export type IntakeStructuredRequest = z.infer<typeof IntakeStructuredRequest>;

/** All three intake endpoints respond with the created DRAFT order (201). */
export const IntakeResponse = Order;

// ---------- CP1: review ----------

/** PATCH /api/orders/:id — reviewer fixes order fields (order must be DRAFT). null clears a field. */
export const EditOrderRequest = z
  .object({
    customerRef: z.string().min(1).nullable().optional(),
    deliveryDate: z.iso.date().nullable().optional(),
    deliveryTimeFrom: TimeOfDay.nullable().optional(),
    deliveryTimeTo: TimeOfDay.nullable().optional(),
    deliveryAddress: z.string().min(1).nullable().optional(),
    actor: Actor,
  })
  .refine(
    (b) =>
      [b.customerRef, b.deliveryDate, b.deliveryTimeFrom, b.deliveryTimeTo, b.deliveryAddress].some((v) => v !== undefined),
    { message: "Change at least one of customerRef, deliveryDate, deliveryTimeFrom, deliveryTimeTo, deliveryAddress" },
  );
export type EditOrderRequest = z.infer<typeof EditOrderRequest>;
export const EditOrderResponse = Order;

/** PATCH /api/orders/:id/lines/:lineId — reviewer fixes one line (order must be DRAFT).
 *  sku: null = "none of these products" (line goes back to Needs review); qty: null = quantity unknown. */
export const EditLineRequest = z
  .object({
    sku: z.string().min(1).nullable().optional(),
    qty: z.number().int().positive().nullable().optional(),
    unit: z.string().min(1).optional(),
    actor: Actor,
  })
  .refine((b) => b.sku !== undefined || b.qty !== undefined || b.unit !== undefined, {
    message: "Change at least one of sku, qty, unit",
  });
export type EditLineRequest = z.infer<typeof EditLineRequest>;
export const EditLineResponse = OrderLine;

/** POST /api/orders/:id/approve — DRAFT -> APPROVED, triggers the country's ERP connector */
export const ApproveRequest = z.object({ actor: Actor });
/** Result of handing an approved order to the country's (simulated) ERP connector. */
export const ErpExport = z.object({
  connector: ConnectorType,
  simulated: z.literal(true), // always labelled SIMULATED in the MVP
  reference: z.string().nullable(), // SE: CSV file name, DK: fake ERP order id, NONE/failed: null
  url: z.string().nullable(), // SE: /files/exports/se/<file>.csv to open the CSV; otherwise null
  error: z.string().nullable(), // set when the simulated ERP failed; the order stays APPROVED
});
export type ErpExport = z.infer<typeof ErpExport>;

export const ApproveResponse = z.object({ order: Order, export: ErpExport });

/** POST /api/orders/:id/export — send an approved order to the ERP again after its last export failed */
export const RetryExportRequest = z.object({ actor: Actor });
export const RetryExportResponse = ErpExport;

/** POST /api/orders/:id/reject — DRAFT -> REJECTED */
export const RejectRequest = z.object({ actor: Actor, reason: z.string().min(5) });

/** POST /api/orders/:id/complaints — a customer complaint, tied to the order it is about (D-030). */
export const ComplaintVia = z.enum(["PHONE", "EMAIL", "SMS", "IN_PERSON"]);
export type ComplaintVia = z.infer<typeof ComplaintVia>;
export const LogComplaintRequest = z.object({
  actor: Actor,
  via: ComplaintVia,
  text: z.string().trim().min(5).max(2000), // what the customer said, in their words
});
export type LogComplaintRequest = z.infer<typeof LogComplaintRequest>;

// ---------- Lists ----------

/** GET /api/orders?country=SE&status=DRAFT */
export const ListOrdersQuery = z.object({
  country: Country.optional(),
  status: OrderStatus.optional(),
});
export const ListOrdersResponse = z.array(OrderSummary);

/** GET /api/orders/:id */
export const GetOrderResponse = Order;

/** GET /api/products?q=cement  (catalog search, max 20) */
export const SearchProductsQuery = z.object({ q: z.string().default("") });
export const SearchProductsResponse = z.array(Product);

// ---------- CP2: picking ----------

/** POST /api/orders/:id/picking/start — APPROVED -> PICKING */
export const StartPickingRequest = z.object({ actor: Actor });

/** POST /api/orders/:id/scans — one barcode read (camera or keyboard-wedge scanner) */
export const ScanRequest = z.object({
  code: z.string().regex(/^\d{8,14}$/, "EAN/GTIN must be 8–14 digits"),
  actor: Actor,
});
export type ScanRequest = z.infer<typeof ScanRequest>;
export const ScanResponse = z.object({
  result: ScanResult,
  message: z.string(), // ready-to-show text, e.g. "Cement 25 kg: 18/20"
  line: OrderLine.nullable(), // null when WRONG_ITEM
  progress: z.object({ picked: z.number().int(), ordered: z.number().int() }), // whole order
});
export type ScanResponse = z.infer<typeof ScanResponse>;

/** POST /api/orders/:id/picking/close — PICKING -> PICKED.
 *  Short lines without override => 409 INCOMPLETE_ORDER with details: { missing: [{lineId, picked, ordered}] } */
export const ClosePickingRequest = z.object({
  actor: Actor,
  override: z.object({ reason: z.string().trim().min(5).max(500) }).optional(), // e.g. "2 bags out of stock"; blanks do not count
});
export type ClosePickingRequest = z.infer<typeof ClosePickingRequest>;
export const ClosePickingResponse = Order;

// ---------- CP3: loading ----------

/** POST /api/orders/:id/loading/photo  (multipart: file=<ALREADY blurred jpeg>, + these fields)
 *  The original photo never leaves the phone. Success sets the order to LOADED. */
export const LoadingPhotoFields = z.object({
  actor: z.string().min(1), // JSON-encoded Actor
  facesDetected: z.coerce.number().int().nonnegative(),
  blurred: z.enum(["true", "false"]).transform((v) => v === "true"),
});
export const LoadingPhotoResponse = LoadingPhoto;

// ---------- Timeline, KPI, country config ----------

/** GET /api/orders/:id/timeline — audit events oldest first */
export const TimelineResponse = z.array(AuditEvent);

/** GET /api/kpi?country=SE */
export const KpiQuery = z.object({ country: Country.optional() });
export const KpiResponse = Kpi;

/** GET /api/country-config */
export const ListCountryConfigResponse = z.array(CountryConfig);

/** PUT /api/country-config/:country */
export const UpdateCountryConfigRequest = CountryConfig.omit({ country: true }).extend({
  enabledCheckpoints: z.array(Checkpoint).min(1, "Enable at least one checkpoint"), // duplicates are ignored
  actor: Actor,
});
export type UpdateCountryConfigRequest = z.infer<typeof UpdateCountryConfigRequest>;
export const UpdateCountryConfigResponse = CountryConfig;

// ---------- Machine-readable endpoint list (docs + future typed client) ----------

export const ENDPOINTS = {
  health: { method: "GET", path: "/health" },
  intakeImage: { method: "POST", path: "/api/intake/image" },
  intakeText: { method: "POST", path: "/api/intake/text" },
  intakeStructured: { method: "POST", path: "/api/intake/structured" },
  listOrders: { method: "GET", path: "/api/orders" },
  getOrder: { method: "GET", path: "/api/orders/:id" },
  editOrder: { method: "PATCH", path: "/api/orders/:id" },
  editLine: { method: "PATCH", path: "/api/orders/:id/lines/:lineId" },
  approve: { method: "POST", path: "/api/orders/:id/approve" },
  reject: { method: "POST", path: "/api/orders/:id/reject" },
  startPicking: { method: "POST", path: "/api/orders/:id/picking/start" },
  scan: { method: "POST", path: "/api/orders/:id/scans" },
  closePicking: { method: "POST", path: "/api/orders/:id/picking/close" },
  loadingPhoto: { method: "POST", path: "/api/orders/:id/loading/photo" },
  timeline: { method: "GET", path: "/api/orders/:id/timeline" },
  logComplaint: { method: "POST", path: "/api/orders/:id/complaints" },
  kpi: { method: "GET", path: "/api/kpi" },
  searchProducts: { method: "GET", path: "/api/products" },
  listCountryConfig: { method: "GET", path: "/api/country-config" },
  updateCountryConfig: { method: "PUT", path: "/api/country-config/:country" },
} as const;
