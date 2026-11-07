import type { Prisma } from "@prisma/client";
import {
  canTransition,
  isTimeWindow,
  type Actor,
  type EditLineRequest,
  type EditOrderRequest,
  type LineFlag,
  type LineHumanValue,
  type OrderStatus,
} from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { HttpError, notFound } from "../../lib/http";
import { writeAudit } from "../audit/service";
import { getConfig } from "../country-config/service";
import { checkLine, checkOrder, mergeFlags } from "../rules/service";
import { orderInclude, toOrder, toOrderLine, toOrderSummary, type OrderRow } from "./mapper";

type Tx = Prisma.TransactionClient;

// ---------- State machine ----------

/**
 * The only way to change Order.status. Checks ORDER_TRANSITIONS (packages/shared/src/state-machine.ts)
 * and updates only if the status is still `from`, so two clicks at once cannot both succeed.
 * Picking (T10) and loading (T13) call this too.
 */
export async function changeStatus(tx: Tx, orderId: string, from: OrderStatus, to: OrderStatus) {
  if (!canTransition(from, to)) {
    throw new HttpError(409, "INVALID_TRANSITION", `Order cannot go from ${from} to ${to}`, { from, to });
  }
  const { count } = await tx.order.updateMany({ where: { id: orderId, status: from }, data: { status: to } });
  if (count === 0) {
    throw new HttpError(409, "INVALID_TRANSITION", "Order status changed meanwhile, reload and try again", { from, to });
  }
}

export async function loadOrder(db: Tx | typeof prisma, id: string): Promise<OrderRow> {
  const order = await db.order.findUnique({ where: { id }, include: orderInclude });
  if (!order) throw notFound("Order");
  return order;
}

/**
 * A line can be picked only when it points to a catalog product and has a quantity.
 * Approve is blocked otherwise, and so is the automatic approval in a country without CP1.
 */
export function unpickableLines(order: OrderRow) {
  return order.lines.filter((l) => !l.productId || !l.qty || l.qty < 1).map((l) => l.lineNo);
}

/**
 * What a person still has to settle before approving (D-027). Same rule as the Approve button (openDecisions in
 * apps/web/src/data/store.ts). SUSPECTED_INJECTION on the order is a warning that stays visible, so it does not count.
 */
export function openDecisions(order: OrderRow) {
  return {
    lines: order.lines.filter((l) => l.flags.length > 0).map((l) => l.lineNo),
    orderFlags: order.flags.filter((f) => f !== "SUSPECTED_INJECTION"),
  };
}

// ---------- Queries ----------

export async function listOrders(filter: { country?: OrderRow["country"]; status?: OrderStatus }) {
  const rows = await prisma.order.findMany({ where: filter, include: orderInclude, orderBy: { createdAt: "desc" } });
  return rows.map(toOrderSummary);
}

export async function getOrder(id: string) {
  return toOrder(await loadOrder(prisma, id));
}

// ---------- CP1 review actions ----------

// After a human edit, AI flags the human has now resolved are dropped and hard rules run again.
// SUSPECTED_INJECTION stays visible: a human looked, but the timeline must still show it was there.
// A line left without a product always needs review: it keeps its match flag, or gets NO_MATCH.
function flagsAfterEdit(old: LineFlag[], hasProduct: boolean): LineFlag[] {
  const kept = old.filter((f) => {
    if (f === "NO_MATCH" || f === "AMBIGUOUS_MATCH") return !hasProduct;
    return f === "SUSPECTED_INJECTION"; // ILLEGIBLE: a human has read it; rule flags: recomputed
  });
  if (!hasProduct && !kept.includes("NO_MATCH") && !kept.includes("AMBIGUOUS_MATCH")) kept.push("NO_MATCH");
  return kept;
}

const toDate = (d: string | null) => (d ? new Date(`${d}T00:00:00Z`) : null);

/** PATCH /api/orders/:id — customer, delivery date, time window or address fixed at review. Order flags are re-checked. */
export async function editOrder(orderId: string, body: EditOrderRequest) {
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    if (order.status !== "DRAFT") {
      throw new HttpError(409, "INVALID_TRANSITION", `Orders can only be edited while DRAFT (now ${order.status})`);
    }
    const before = toOrder(order);
    const pick = <K extends keyof typeof before>(k: K & keyof EditOrderRequest) =>
      (body[k] !== undefined ? body[k] : before[k]) as (typeof before)[K];
    const after = {
      customerRef: pick("customerRef"),
      deliveryDate: pick("deliveryDate"),
      deliveryTimeFrom: pick("deliveryTimeFrom"),
      deliveryTimeTo: pick("deliveryTimeTo"),
      deliveryAddress: pick("deliveryAddress"),
    };
    // Checked on the final window: the request may change only one end.
    if (!isTimeWindow(after.deliveryTimeFrom, after.deliveryTimeTo)) {
      throw new HttpError(400, "VALIDATION_ERROR", "Delivery time: start must be before end", {
        deliveryTimeFrom: after.deliveryTimeFrom,
        deliveryTimeTo: after.deliveryTimeTo,
      });
    }
    const flags = mergeFlags(
      order.flags.filter((f) => f === "SUSPECTED_INJECTION" || f === "NOT_AN_ORDER"),
      checkOrder(after),
    );
    await tx.order.update({
      where: { id: orderId },
      data: { ...after, deliveryDate: toDate(after.deliveryDate), flags },
    });
    await writeAudit(tx, {
      orderId,
      checkpoint: "CP1",
      actor: body.actor,
      type: "ORDER_EDITED",
      payload: {
        before: {
          customerRef: before.customerRef,
          deliveryDate: before.deliveryDate,
          deliveryTimeFrom: before.deliveryTimeFrom,
          deliveryTimeTo: before.deliveryTimeTo,
          deliveryAddress: before.deliveryAddress,
          flags: before.flags,
        },
        after: { ...after, flags },
      },
    });
    return toOrder(await loadOrder(tx, orderId));
  });
}

export async function editLine(orderId: string, lineId: string, body: EditLineRequest) {
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    if (order.status !== "DRAFT") {
      throw new HttpError(409, "INVALID_TRANSITION", `Lines can only be edited while DRAFT (now ${order.status})`);
    }
    const line = order.lines.find((l) => l.id === lineId);
    if (!line) throw notFound("Order line");

    let product = line.product;
    if (body.sku === null) {
      product = null;
    } else if (body.sku !== undefined) {
      product = await tx.product.findUnique({ where: { sku: body.sku } });
      if (!product) throw new HttpError(400, "VALIDATION_ERROR", `Unknown SKU ${body.sku}`);
    }
    const qty = body.qty !== undefined ? body.qty : line.qty;
    const unit = body.unit ?? (body.sku ? product!.unit : line.unit);
    const flags = mergeFlags(
      flagsAfterEdit(line.flags, product !== null),
      checkLine({ product, skuGivenButUnknown: false, qty, unit }),
    );

    // Snapshot of the line after this edit + who did it (the Review screen shows "checked by").
    const humanValue: LineHumanValue = {
      sku: product?.sku ?? null,
      qty,
      unit,
      by: body.actor.name,
      at: new Date().toISOString(),
    };
    const updated = await tx.orderLine.update({
      where: { id: line.id },
      data: { productId: product?.id ?? null, qty, unit, flags, humanValue },
      include: { product: true },
    });

    await writeAudit(tx, {
      orderId,
      checkpoint: "CP1",
      actor: body.actor,
      type: "LINE_EDITED",
      payload: {
        lineNo: line.lineNo,
        before: { sku: line.product?.sku ?? null, qty: line.qty, unit: line.unit, flags: line.flags },
        after: { sku: product?.sku ?? null, qty, unit, flags },
      },
    });
    return toOrderLine(updated);
  });
}

export async function approveOrder(orderId: string, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    const blocked = unpickableLines(order);
    if (order.status === "DRAFT" && order.lines.length === 0) {
      throw new HttpError(409, "INVALID_TRANSITION", "An order with no lines cannot be approved", { lines: [] });
    }
    if (order.status === "DRAFT" && blocked.length > 0) {
      throw new HttpError(409, "INVALID_TRANSITION", "Every line needs a product and a quantity before approval", {
        lines: blocked,
      });
    }
    const open = openDecisions(order);
    if (order.status === "DRAFT" && (open.lines.length > 0 || open.orderFlags.length > 0)) {
      throw new HttpError(409, "INVALID_TRANSITION", "Every flag needs a decision by a person before approval", open);
    }
    await changeStatus(tx, orderId, order.status, "APPROVED");

    const { connector } = await getConfig(tx, order.country);
    await writeAudit(tx, {
      orderId,
      checkpoint: "CP1",
      actor,
      type: "ORDER_APPROVED",
      payload: { connector, needsReviewLines: order.lines.filter((l) => l.flags.length > 0).length },
    });
    // The ERP export runs after this commits (router calls connectors/exportOrder), so a down ERP
    // never undoes a human approval.
    return toOrder(await loadOrder(tx, orderId));
  });
}

export async function rejectOrder(orderId: string, actor: Actor, reason: string) {
  return prisma.$transaction(async (tx) => {
    const order = await loadOrder(tx, orderId);
    await changeStatus(tx, orderId, order.status, "REJECTED");
    await tx.order.update({ where: { id: orderId }, data: { rejectReason: reason } });
    await writeAudit(tx, { orderId, checkpoint: "CP1", actor, type: "ORDER_REJECTED", payload: { reason } });
    return toOrder(await loadOrder(tx, orderId));
  });
}
