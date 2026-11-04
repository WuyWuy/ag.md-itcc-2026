import { z } from "zod";
import type { Order } from "@agmd/shared";

// SIMULATED ERP Denmark: orders are sent as JSON to an API (fake, runs inside this server).
// The schema is the "ERP's" contract, so the fake server validates what the connector sends.

export const DkErpOrder = z.object({
  externalRef: z.string().min(1), // our order id; the ERP uses it to ignore repeats
  depot: z.string().min(1),
  customer: z.object({ ref: z.string().nullable(), deliveryAddress: z.string().nullable() }),
  delivery: z.object({
    date: z.iso.date().nullable(),
    timeFrom: z.string().nullable(),
    timeTo: z.string().nullable(),
  }),
  lines: z
    .array(
      z.object({
        lineNo: z.number().int().positive(),
        sku: z.string().min(1),
        ean: z.string().nullable(),
        description: z.string(),
        quantity: z.number().int().positive(),
        unit: z.string().nullable(),
      }),
    )
    .min(1),
  approvedBy: z.string().min(1),
  approvedAt: z.iso.datetime(),
});
export type DkErpOrder = z.infer<typeof DkErpOrder>;

export function buildDkPayload(order: Order, approvedBy: string, approvedAt: Date): DkErpOrder {
  return {
    externalRef: order.id,
    depot: order.depot,
    customer: { ref: order.customerRef, deliveryAddress: order.deliveryAddress },
    delivery: { date: order.deliveryDate, timeFrom: order.deliveryTimeFrom, timeTo: order.deliveryTimeTo },
    lines: order.lines.map((l) => ({
      lineNo: l.lineNo,
      sku: l.product?.sku ?? "",
      ean: l.product?.ean ?? null,
      description: l.product?.nameSv ?? l.rawText,
      quantity: l.qty ?? 0,
      unit: l.unit ?? l.product?.unit ?? null,
    })),
    approvedBy,
    approvedAt: approvedAt.toISOString(),
  };
}
