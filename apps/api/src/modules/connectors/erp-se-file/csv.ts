import type { Order } from "@agmd/shared";

// SIMULATED ERP Sweden: the order is handed over as a CSV file (V1 slide 10 "start with file export").
// Pure functions, tested in csv.test.ts.

export const CSV_COLUMNS = [
  "order_id",
  "line_no",
  "sku",
  "ean",
  "product_name",
  "qty",
  "unit",
  "customer_ref",
  "delivery_date",
  "delivery_from",
  "delivery_to",
  "delivery_address",
  "depot",
  "approved_by",
  "approved_at",
] as const;

/** Semicolon-separated (Swedish Excel uses comma as decimal sign); quotes only when needed. */
export function csvCell(v: string | number | null): string {
  if (v === null) return "";
  const s = String(v);
  return /[;"\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * One row per order line. UTF-8 with BOM so Excel shows å/ä/ö, CRLF line ends.
 * Lines without a product cannot be approved (D-009), so sku is always set here.
 */
export function buildSeCsv(order: Order, approvedBy: string, approvedAt: Date): string {
  const rows = order.lines.map((l) =>
    [
      order.id,
      l.lineNo,
      l.product?.sku ?? null,
      l.product?.ean ?? null,
      l.product?.nameSv ?? l.rawText,
      l.qty,
      l.unit ?? l.product?.unit ?? null,
      order.customerRef,
      order.deliveryDate,
      order.deliveryTimeFrom,
      order.deliveryTimeTo,
      order.deliveryAddress,
      order.depot,
      approvedBy,
      approvedAt.toISOString(),
    ]
      .map(csvCell)
      .join(";"),
  );
  return "﻿" + [CSV_COLUMNS.join(";"), ...rows].join("\r\n") + "\r\n";
}

/** e.g. SE_20261104-104200_cmw1rv7zm0000ucz4eu9v6ge2.csv (UTC time, sorts by export time). */
export function seCsvFileName(orderId: string, at: Date): string {
  const stamp = at.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
  return `SE_${stamp}_${orderId}.csv`;
}
