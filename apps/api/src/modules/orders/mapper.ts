import type { Prisma, Product as ProductRow } from "@prisma/client";
import type { Order, OrderLine, OrderSummary, Product } from "@agmd/shared";

// Database rows -> the JSON shapes in @agmd/shared (dates become ISO strings, needsReview is computed).

/** Use with findUnique/findMany so the row has everything toOrder() needs. */
export const orderInclude = {
  lines: { orderBy: { lineNo: "asc" }, include: { product: true } },
} satisfies Prisma.OrderInclude;

export type OrderRow = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type LineRow = OrderRow["lines"][number];

const dateOnly = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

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
    aiValue: l.aiValue,
    humanValue: l.humanValue,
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
    deliveryAddress: o.deliveryAddress,
    sourceFileUrl: o.sourceFile, // intake/image (T11) decides how uploaded files are served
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
    createdAt: o.createdAt.toISOString(),
    lineCount: o.lines.length,
    needsReviewCount: o.lines.filter((l) => l.flags.length > 0).length,
  };
}
