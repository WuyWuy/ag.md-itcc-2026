import type { Prisma } from "@prisma/client";
import type { Actor, ClosePickingRequest, Order, ScanResponse } from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/http";
import { writeAudit } from "../audit/service";
import { requireCheckpoint } from "../country-config/service";
import { changeStatus, loadOrder } from "../orders/service";
import { toOrder, toOrderLine, type OrderRow } from "../orders/mapper";
import { classifyScan, missingLines, progress, scanMessage, type MissingLine, type PickLine } from "./logic";

type Tx = Prisma.TransactionClient;

// Endpoints 10–12 of docs/api-contract.md (CP2). Decisions: D-005 (duplicate window), D-013 (this module).

/** Row lock on the order: scans and close for one order run one at a time, so counts never race. */
async function lockOrder(tx: Tx, orderId: string): Promise<OrderRow> {
  await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
  return loadOrder(tx, orderId);
}

const toPickLines = (o: OrderRow): PickLine[] =>
  o.lines.map((l) => ({
    id: l.id,
    lineNo: l.lineNo,
    ean: l.product?.ean ?? null,
    barcoded: l.product?.barcoded ?? false,
    qty: l.qty,
    pickedQty: l.pickedQty,
  }));

/** APPROVED -> PICKING. Used by the start endpoint and by the first scan (auto-start). */
async function start(tx: Tx, order: OrderRow, actor: Actor, auto: boolean) {
  await requireCheckpoint(tx, order.country, "CP2");
  await changeStatus(tx, order.id, order.status, "PICKING");
  await writeAudit(tx, { orderId: order.id, checkpoint: "CP2", actor, type: "PICKING_STARTED", payload: { auto } });
}

export async function startPicking(orderId: string, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const order = await lockOrder(tx, orderId);
    await start(tx, order, actor, false);
    return toOrder(await loadOrder(tx, orderId));
  });
}

export async function scan(orderId: string, code: string, actor: Actor): Promise<ScanResponse> {
  return prisma.$transaction(async (tx) => {
    let order = await lockOrder(tx, orderId);
    // Checked on every scan, not only at start: an order already PICKING when its country switches CP2 off
    // (seed ord_1038 in Sweden after D-031) must not be counted on.
    await requireCheckpoint(tx, order.country, "CP2");
    if (order.status === "APPROVED") {
      await start(tx, order, actor, true); // picker scanned without pressing Start
      order = await loadOrder(tx, orderId);
    }
    if (order.status !== "PICKING") {
      throw new HttpError(409, "INVALID_TRANSITION", `Scanning needs a PICKING order (now ${order.status})`, {
        status: order.status,
      });
    }

    const previous = await tx.scanEvent.findFirst({
      where: { orderId, code },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    const now = new Date();
    const lines = toPickLines(order);
    const decision = classifyScan(lines, code, previous?.createdAt ?? null, now);

    let line = decision.line;
    if (decision.result === "OK") {
      await tx.orderLine.update({ where: { id: decision.line.id }, data: { pickedQty: { increment: 1 } } });
      line = { ...decision.line, pickedQty: decision.line.pickedQty + 1 };
    }
    await tx.scanEvent.create({
      data: { orderId, orderLineId: line?.id ?? null, code, result: decision.result, actor: actor.name, createdAt: now },
    });

    const row = line ? order.lines.find((l) => l.id === line!.id)! : null;
    const name =
      row?.product?.nameSv ??
      (await tx.product.findUnique({ where: { ean: code }, select: { nameSv: true } }))?.nameSv ??
      null;
    const message = scanMessage(decision.result, name, code, line?.pickedQty ?? 0, line?.qty ?? 0);

    await writeAudit(tx, {
      orderId,
      checkpoint: "CP2",
      actor,
      type: "ITEM_SCANNED",
      payload: {
        code,
        result: decision.result,
        lineNo: line?.lineNo ?? null,
        picked: line?.pickedQty ?? null,
        ordered: line?.qty ?? null,
        product: name,
      },
    });

    const updated = await loadOrder(tx, orderId);
    const updatedLine = line ? updated.lines.find((l) => l.id === line!.id)! : null;
    return {
      result: decision.result,
      message,
      line: updatedLine ? toOrderLine(updatedLine) : null,
      progress: progress(toPickLines(updated)),
    };
  });
}

/**
 * PICKING -> PICKED. Short lines block closing (V1 slide 6) unless a written override is given;
 * the blocked attempt itself is audited (CLOSE_BLOCKED) so the KPI can count it.
 */
export async function closePicking(orderId: string, body: ClosePickingRequest) {
  const outcome = await prisma.$transaction(async (tx): Promise<{ blocked: MissingLine[] } | { order: Order }> => {
    const order = await lockOrder(tx, orderId);
    await requireCheckpoint(tx, order.country, "CP2");
    if (order.status !== "PICKING") {
      throw new HttpError(409, "INVALID_TRANSITION", `Only a PICKING order can be closed (now ${order.status})`, {
        status: order.status,
      });
    }
    const missing = missingLines(toPickLines(order));

    if (missing.length > 0 && !body.override) {
      await writeAudit(tx, { orderId, checkpoint: "CP2", actor: body.actor, type: "CLOSE_BLOCKED", payload: { missing } });
      return { blocked: missing };
    }

    if (missing.length > 0 && body.override) {
      const reason = body.override.reason;
      await tx.override.createMany({
        data: missing.map((m) => ({
          orderId,
          orderLineId: m.lineId,
          checkpoint: "CP2" as const,
          reason,
          actor: body.actor.name,
        })),
      });
      await writeAudit(tx, { orderId, checkpoint: "CP2", actor: body.actor, type: "OVERRIDE", payload: { reason, missing } });
    }
    // An override sent while nothing is missing is ignored: there is nothing to excuse.

    await changeStatus(tx, orderId, "PICKING", "PICKED");
    await writeAudit(tx, {
      orderId,
      checkpoint: "CP2",
      actor: body.actor,
      type: "PICKING_CLOSED",
      payload: { overridden: missing.length > 0, ...progress(toPickLines(order)) },
    });
    return { order: toOrder(await loadOrder(tx, orderId)) };
  });

  // Thrown after the transaction so the CLOSE_BLOCKED event is kept.
  if ("blocked" in outcome) throw incomplete(outcome.blocked);
  return outcome.order;
}

function incomplete(missing: MissingLine[]) {
  const short = missing.reduce((n, m) => n + (m.ordered - m.picked), 0);
  return new HttpError(
    409,
    "INCOMPLETE_ORDER",
    `${short} item(s) still missing. Scan them, or override with a written reason.`,
    { missing },
  );
}
