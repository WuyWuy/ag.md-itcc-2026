import { z } from "zod";
import {
  AuditEventType,
  Checkpoint,
  ConnectorType,
  Country,
  LineFlag,
  OrderChannel,
  OrderFlag,
  OrderStatus,
  Role,
  ScanResult,
} from "../enums";

// Shapes as they travel over HTTP (JSON). Dates are ISO strings, not Date objects.
const Id = z.string().min(1);
const Timestamp = z.iso.datetime();
const DateOnly = z.iso.date(); // "2026-11-12"
/** "07:30": time of day in the depot's own time zone (no date, no zone, so it never shifts). */
export const TimeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:mm");

/** A delivery window is valid when start is before end (either end may be open). */
export const isTimeWindow = (from: string | null | undefined, to: string | null | undefined) => !from || !to || from < to;

/** Who did it. No login in the MVP: the role picker sets this and every write request sends it. */
export const Actor = z.object({
  name: z.string().min(1), // "Anna", "Johan", "Lars"
  role: Role,
});
export type Actor = z.infer<typeof Actor>;

export const Product = z.object({
  id: Id,
  sku: z.string(),
  ean: z.string().nullable(),
  nameSv: z.string(),
  unit: z.string(),
  barcoded: z.boolean(),
  aliases: z.array(z.string()), // lowercase synonyms ("gips", "reglar") for fuzzy matching
});
export type Product = z.infer<typeof Product>;

// ---------- CP1: what packages/ai returns (contract between Quang and Huy) ----------

export const MatchCandidate = z.object({
  sku: z.string(),
  nameSv: z.string(),
  score: z.number().min(0).max(1), // fuzzy-search score, NOT model self-confidence
});
export type MatchCandidate = z.infer<typeof MatchCandidate>;

export const DraftOrderLine = z.object({
  lineNo: z.number().int().positive(),
  rawText: z.string(), // exactly as written, e.g. "20 säckar cement"
  description: z.string(), // what the model understood, e.g. "cement"
  qty: z.number().int().positive().nullable(),
  unit: z.string().nullable(),
  illegible: z.boolean(),
  candidates: z.array(MatchCandidate).max(5), // top-5 from fuzzy search
  matchedSku: z.string().nullable(), // must be one of candidates[].sku, or null = "unclear"
  flags: z.array(LineFlag), // set by AI pipeline + hard rules; non-empty => Needs review
});
export type DraftOrderLine = z.infer<typeof DraftOrderLine>;

export const AiRunInfo = z.object({
  promptVersion: z.string(), // e.g. "cp1-extract@v1"
  model: z.string(),
  latencyMs: z.number().int().nonnegative(),
  inputHash: z.string(),
  replayed: z.boolean(), // true = served from cache/replay (must be labelled on UI)
});
export type AiRunInfo = z.infer<typeof AiRunInfo>;

export const DraftOrder = z.object({
  channel: OrderChannel,
  customerRef: z.string().nullable(),
  deliveryDate: DateOnly.nullable(),
  deliveryAddress: z.string().nullable(),
  // Requested delivery window, same meaning as Order.deliveryTimeFrom/To: "kl 7" -> To only, "efter 12" -> From only, "7-9" -> both.
  deliveryTimeFrom: TimeOfDay.nullable().default(null),
  deliveryTimeTo: TimeOfDay.nullable().default(null),
  lines: z.array(DraftOrderLine),
  flags: z.array(OrderFlag),
  ai: AiRunInfo.nullable(), // null when no AI was used (WEBSHOP/EDI/MANUAL)
});
export type DraftOrder = z.infer<typeof DraftOrder>;

// ---------- Customer from the country's CRM (read only, D-029) ----------

/** A building site the customer has on file in the CRM, with the address goods go to. */
export const CustomerSite = z.object({ name: z.string(), address: z.string() });
export type CustomerSite = z.infer<typeof CustomerSite>;

/**
 * Who sent the order, as the CRM knows them. Only these fields leave the connector: e-mail and phone
 * are used to find the customer and are never returned or stored.
 */
export const CrmCustomer = z.object({
  name: z.string(),
  company: z.string().nullable(),
  sites: z.array(CustomerSite),
});
export type CrmCustomer = z.infer<typeof CrmCustomer>;

/**
 * Looked up when the order is read, never saved on the order. `customer: null` = "Unknown customer":
 * the review goes on as before. SALESFORCE is the simulated Salesforce; CSV_EXPORT is the customer list
 * file used while Salesforce is not ready.
 */
export const CustomerLookup = z.object({
  source: z.enum(["SALESFORCE", "CSV_EXPORT"]),
  simulated: z.literal(true),
  matchedOn: z.enum(["email", "phone", "name", "company"]).nullable(),
  customer: CrmCustomer.nullable(),
  site: CustomerSite.nullable(), // the site this order goes to, when the order makes it clear
  siteFrom: z.enum(["address", "message", "only-site"]).nullable(),
});
export type CustomerLookup = z.infer<typeof CustomerLookup>;

// ---------- Orders as stored and shown on screens ----------

/** The customer's original message, shown next to the draft on the Review screen. */
export const SourceMessage = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("sms"), from: z.string(), sentAt: Timestamp, body: z.string() }),
  z.object({ kind: z.literal("email"), from: z.string(), subject: z.string(), sentAt: Timestamp, body: z.string() }),
  z.object({ kind: z.literal("photo"), from: z.string(), sentAt: Timestamp, url: z.string(), fileName: z.string() }),
  z.object({ kind: z.literal("structured"), system: z.enum(["Webshop", "EDI", "Manual"]) }),
]);
export type SourceMessage = z.infer<typeof SourceMessage>;

/** OrderLine.aiValue: what the AI proposed for the line (null for webshop/EDI/manual lines). */
export const LineAiValue = DraftOrderLine.pick({ description: true, candidates: true, matchedSku: true });
export type LineAiValue = z.infer<typeof LineAiValue>;

/** OrderLine.humanValue: the line after the last human edit, and who made it. */
export const LineHumanValue = z.object({
  sku: z.string().nullable(),
  qty: z.number().int().nullable(),
  unit: z.string().nullable(),
  by: z.string(),
  at: Timestamp,
});
export type LineHumanValue = z.infer<typeof LineHumanValue>;

export const OrderLine = z.object({
  id: Id,
  lineNo: z.number().int().positive(),
  rawText: z.string(),
  product: Product.nullable(),
  qty: z.number().int().nullable(),
  unit: z.string().nullable(),
  flags: z.array(LineFlag),
  needsReview: z.boolean(), // = flags.length > 0 (computed by API)
  aiValue: LineAiValue.nullable(),
  humanValue: LineHumanValue.nullable(),
  pickedQty: z.number().int().nonnegative(), // picking progress: pickedQty / qty  -> "18/20"
});
export type OrderLine = z.infer<typeof OrderLine>;

export const Order = z.object({
  id: Id,
  country: Country,
  depot: z.string(),
  channel: OrderChannel,
  status: OrderStatus,
  customerRef: z.string().nullable(),
  deliveryDate: DateOnly.nullable(),
  // Requested delivery window, optional: both null = any time; only one set = "after 07:00" / "before 09:00".
  deliveryTimeFrom: TimeOfDay.nullable(),
  deliveryTimeTo: TimeOfDay.nullable(),
  deliveryAddress: z.string().nullable(),
  sourceFileUrl: z.string().nullable(),
  source: SourceMessage,
  ai: AiRunInfo.nullable(), // latest AI run for this order; null when no AI was used
  rejectReason: z.string().nullable(),
  flags: z.array(OrderFlag),
  // From the country's CRM when the order is read (SE: simulated Salesforce). null = no CRM connected in this country.
  customer: CustomerLookup.nullable().optional(),
  lines: z.array(OrderLine),
  createdAt: Timestamp,
  updatedAt: Timestamp,
});
export type Order = z.infer<typeof Order>;

/** Lighter shape for lists (Inbox, pick queue). */
export const OrderSummary = Order.pick({
  id: true,
  country: true,
  depot: true,
  channel: true,
  status: true,
  customerRef: true,
  deliveryDate: true,
  deliveryTimeFrom: true,
  deliveryTimeTo: true,
  source: true,
  flags: true,
  customer: true,
  createdAt: true,
}).extend({
  lineCount: z.number().int().nonnegative(),
  needsReviewCount: z.number().int().nonnegative(),
});
export type OrderSummary = z.infer<typeof OrderSummary>;

// ---------- CP2 / CP3 ----------

export const ScanEvent = z.object({
  id: Id,
  orderLineId: Id.nullable(),
  code: z.string(),
  result: ScanResult,
  actor: z.string(),
  createdAt: Timestamp,
});
export type ScanEvent = z.infer<typeof ScanEvent>;

export const Override = z.object({
  id: Id,
  orderLineId: Id.nullable(),
  checkpoint: Checkpoint,
  reason: z.string().min(5),
  actor: z.string(),
  createdAt: Timestamp,
});
export type Override = z.infer<typeof Override>;

export const LoadingPhoto = z.object({
  id: Id,
  orderId: Id,
  url: z.string(),
  blurred: z.boolean(),
  facesDetected: z.number().int().nonnegative(),
  actor: z.string(),
  createdAt: Timestamp,
});
export type LoadingPhoto = z.infer<typeof LoadingPhoto>;

// ---------- Audit, timeline, config, KPI ----------

export const AuditEvent = z.object({
  id: Id,
  orderId: Id.nullable(),
  checkpoint: Checkpoint.nullable(),
  actor: z.string(),
  actorRole: Role.nullable(),
  type: AuditEventType,
  payload: z.unknown().nullable(),
  createdAt: Timestamp,
});
export type AuditEvent = z.infer<typeof AuditEvent>;

export const CountryConfig = z.object({
  country: Country,
  enabledCheckpoints: z.array(Checkpoint), // SE: [CP1] (Round 3 pilot), DK: [CP1], NO: [CP2]
  connector: ConnectorType,
  aiEnabled: z.boolean(),
});
export type CountryConfig = z.infer<typeof CountryConfig>;

export const Kpi = z.object({
  country: Country.nullable(), // null = all countries
  ordersByStatus: z.record(OrderStatus, z.number().int().nonnegative()),
  errorsBlockedByCheckpoint: z.record(Checkpoint, z.number().int().nonnegative()),
  overrides: z.number().int().nonnegative(),
});
export type Kpi = z.infer<typeof Kpi>;
