import { z } from "zod";

// RULE: these lists must match the enums in apps/api/prisma/schema.prisma exactly.

export const Country = z.enum(["SE", "DK", "NO"]);
export type Country = z.infer<typeof Country>;

export const Checkpoint = z.enum(["CP1", "CP2", "CP3"]);
export type Checkpoint = z.infer<typeof Checkpoint>;

export const OrderStatus = z.enum(["DRAFT", "APPROVED", "REJECTED", "PICKING", "PICKED", "LOADED"]);
export type OrderStatus = z.infer<typeof OrderStatus>;

export const OrderChannel = z.enum(["IMAGE", "TEXT", "WEBSHOP", "EDI", "MANUAL"]);
export type OrderChannel = z.infer<typeof OrderChannel>;

export const LineFlag = z.enum([
  "NO_MATCH",
  "AMBIGUOUS_MATCH",
  "ILLEGIBLE",
  "UNKNOWN_SKU",
  "UNIT_MISMATCH",
  "QTY_OUT_OF_RANGE",
  "MISSING_QTY",
  "NON_INTEGER_QTY",
  "SUSPECTED_INJECTION",
]);
export type LineFlag = z.infer<typeof LineFlag>;

export const OrderFlag = z.enum(["MISSING_DELIVERY_DATE", "MISSING_DELIVERY_ADDRESS", "SUSPECTED_INJECTION", "NOT_AN_ORDER"]);
export type OrderFlag = z.infer<typeof OrderFlag>;

export const ScanResult = z.enum(["OK", "WRONG_ITEM", "DUPLICATE", "OVER"]);
export type ScanResult = z.infer<typeof ScanResult>;

export const Role = z.enum(["ORDER_DESK", "PICKER", "LOADER", "SUPERVISOR"]);
export type Role = z.infer<typeof Role>;

export const ConnectorType = z.enum(["NONE", "ERP_SE_FILE", "ERP_DK_API"]);
export type ConnectorType = z.infer<typeof ConnectorType>;

// Audit event types (stored as text in AuditEvent.type)
export const AuditEventType = z.enum([
  "ORDER_CREATED",
  "AI_EXTRACTED",
  "LINE_EDITED",
  "ORDER_APPROVED",
  "ORDER_REJECTED",
  "ERP_EXPORTED",
  "ERP_EXPORT_FAILED", // simulated ERP unreachable; order stays APPROVED, export can be retried
  "PICKING_STARTED",
  "ITEM_SCANNED",
  "CLOSE_BLOCKED",
  "OVERRIDE",
  "PICKING_CLOSED",
  "LOAD_BLOCKED", // loading photo refused because the order is not ready yet (409)
  "PHOTO_ATTACHED",
  "COUNTRY_CONFIG_CHANGED",
  "ORDER_EDITED", // delivery date/address or customer changed at review
  "COMPLAINT_RECEIVED", // the customer complained about this order (D-030); checkpoint null
]);
export type AuditEventType = z.infer<typeof AuditEventType>;
