import type { Prisma, Product as ProductRow } from "@prisma/client";
import type {
  AiRunInfo,
  LineAiValue,
  LineHumanValue,
  Order,
  OrderLine,
  OrderSummary,
  Product,
  SourceMessage,
} from "@agmd/shared";

// Database rows -> the JSON shapes in @agmd/shared (dates become ISO strings, needsReview is computed).

/** Use with findUnique/findMany so the row has everything toOrder() needs. */
export const orderInclude = {
  lines: { orderBy: { lineNo: "asc" }, include: { product: true } },
  aiRuns: { orderBy: { createdAt: "desc" }, take: 1 },
} satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type LineRow = OrderRow["lines"][number];

const dateOnly = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

const STRUCTURED_SYSTEM = { WEBSHOP: "Webshop", EDI: "EDI", MANUAL: "Manual" } as const;

/** Intake stores Order.source. Rows without it (older data) get one rebuilt from what is known. */
function sourceOf(o: OrderRow): SourceMessage {
  if (o.source) return o.source as SourceMessage;
  if (o.channel === "WEBSHOP" || o.channel === "EDI" || o.channel === "MANUAL") {
    return { kind: "structured", system: STRUCTURED_SYSTEM[o.channel] };
  }
  const from = o.customerRef ?? "Unknown";
  const sentAt = o.createdAt.toISOString();
  if (o.channel === "IMAGE" && o.sourceFile) {
    return { kind: "photo", from, sentAt, url: o.sourceFile, fileName: o.sourceFile.split("/").pop() ?? o.sourceFile };
  }
  return { kind: "sms", from, sentAt, body: o.lines.map((l) => l.rawText).join("\n") };
}

function aiOf(o: OrderRow): AiRunInfo | null {
  const run = o.aiRuns[0];
  if (!run) return null;
  return {
    promptVersion: run.promptVersion,
    model: run.model,
    latencyMs: run.latencyMs,
    inputHash: run.inputHash,
    replayed: run.replayed,
  };
}

export function toProduct(p: ProductRow): Product {
  return { id: p.id, sku: p.sku, ean: p.ean, nameSv: p.nameSv, unit: p.unit, barcoded: p.barcoded, aliases: p.aliases };
}

export function toOrderLine(l: LineRow): OrderLine {
  return {
    id: l.id,
    lineNo: l.lineNo,
    rawText: l.rawText,
    product: l.product ? toProduct(l.product) : null,
    qty: l.qty,
    unit: l.unit,
    flags: l.flags,
    needsReview: l.flags.length > 0,
    aiValue: l.aiValue as LineAiValue | null,
    humanValue: l.humanValue as LineHumanValue | null,
    pickedQty: l.pickedQty,
  };
}

export function toOrder(o: OrderRow): Order {
  return {
    id: o.id,
    country: o.country,
    depot: o.depot,
    channel: o.channel,
    status: o.status,
    customerRef: o.customerRef,
    deliveryDate: dateOnly(o.deliveryDate),
    deliveryTimeFrom: o.deliveryTimeFrom,
    deliveryTimeTo: o.deliveryTimeTo,
    deliveryAddress: o.deliveryAddress,
    sourceFileUrl: o.sourceFile, // intake/image (T11) decides how uploaded files are served
    source: sourceOf(o),
    ai: aiOf(o),
    rejectReason: o.rejectReason,
    flags: o.flags,
    lines: o.lines.map(toOrderLine),
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
  };
}

export function toOrderSummary(o: OrderRow): OrderSummary {
  return {
    id: o.id,
    country: o.country,
    depot: o.depot,
    channel: o.channel,
    status: o.status,
    customerRef: o.customerRef,
    deliveryDate: dateOnly(o.deliveryDate),
    deliveryTimeFrom: o.deliveryTimeFrom,
    deliveryTimeTo: o.deliveryTimeTo,
    source: sourceOf(o),
    flags: o.flags,
    createdAt: o.createdAt.toISOString(),
    lineCount: o.lines.length,
    needsReviewCount: o.lines.filter((l) => l.flags.length > 0).length,
  };
}
