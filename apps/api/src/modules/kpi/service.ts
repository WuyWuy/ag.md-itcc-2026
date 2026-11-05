import type { AuditEventType, Country, Kpi, OrderStatus } from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { countCorrectedLines } from "./logic";

const NO_ORDERS: Record<OrderStatus, number> = { DRAFT: 0, APPROVED: 0, REJECTED: 0, PICKING: 0, PICKED: 0, LOADED: 0 };

/**
 * GET /api/kpi. Definitions are in D-019 of docs/decision-log.md:
 * CP1 = lines a person corrected + orders rejected.
 * CP2 = WRONG_ITEM, OVER and DUPLICATE scans + orders whose close was blocked.
 * CP3 = orders that tried to load before they were ready.
 * overrides = written decisions to close short (one per close, however many lines were short).
 */
export async function getKpi(country?: Country): Promise<Kpi> {
  const inCountry = country ? { order: { country } } : {};
  const audits = (type: AuditEventType) => ({ type, ...inCountry });
  // A person who retries the same blocked step stopped one error, not several: each order counts once.
  const ordersWith = async (type: AuditEventType) =>
    (await prisma.auditEvent.findMany({ where: audits(type), distinct: ["orderId"], select: { orderId: true } })).length;

  const [statusRows, lineEdits, rejected, badScans, closeBlocked, loadBlocked, overrides] = await Promise.all([
    prisma.order.groupBy({ by: ["status"], where: country ? { country } : {}, _count: { _all: true } }),
    prisma.auditEvent.findMany({
      where: audits("LINE_EDITED"),
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { orderId: true, payload: true },
    }),
    prisma.auditEvent.count({ where: audits("ORDER_REJECTED") }),
    prisma.scanEvent.count({ where: { result: { in: ["WRONG_ITEM", "OVER", "DUPLICATE"] }, ...inCountry } }),
    ordersWith("CLOSE_BLOCKED"),
    ordersWith("LOAD_BLOCKED"),
    prisma.auditEvent.count({ where: audits("OVERRIDE") }),
  ]);

  const ordersByStatus = { ...NO_ORDERS };
  for (const row of statusRows) ordersByStatus[row.status] = row._count._all;

  return {
    country: country ?? null,
    ordersByStatus,
    errorsBlockedByCheckpoint: {
      CP1: countCorrectedLines(lineEdits) + rejected,
      CP2: badScans + closeBlocked,
      CP3: loadBlocked,
    },
    overrides,
  };
}
