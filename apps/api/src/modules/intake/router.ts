import { Router } from "express";
import { IntakeStructuredRequest } from "@agmd/shared";
import { parse } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { writeAudit } from "../audit/service";
import { checkLine, checkOrder } from "../rules/service";
import { changeStatus, loadOrder, unpickableLines } from "../orders/service";
import { toOrder } from "../orders/mapper";
import { getConfig } from "../country-config/service";
import { exportOrder } from "../connectors";

// Endpoint 4 of docs/api-contract.md (webshop / EDI / manual entry, no AI). Image and text intake: T11.
export const intakeRouter = Router();

const STRUCTURED_SYSTEM = { WEBSHOP: "Webshop", EDI: "EDI", MANUAL: "Manual" } as const;

intakeRouter.post("/structured", async (req, res) => {
  const body = parse(IntakeStructuredRequest, req.body);

  const order = await prisma.$transaction(async (tx) => {
    const products = await tx.product.findMany({ where: { sku: { in: body.lines.map((l) => l.sku) } } });
    const bySku = new Map(products.map((p) => [p.sku, p]));

    const created = await tx.order.create({
      data: {
        country: body.country,
        depot: body.depot,
        channel: body.channel,
        customerRef: body.customerRef,
        deliveryDate: body.deliveryDate ? new Date(`${body.deliveryDate}T00:00:00Z`) : null,
        deliveryTimeFrom: body.deliveryTimeFrom,
        deliveryTimeTo: body.deliveryTimeTo,
        deliveryAddress: body.deliveryAddress,
        source: { kind: "structured", system: STRUCTURED_SYSTEM[body.channel] },
        flags: checkOrder(body),
        lines: {
          create: body.lines.map((l, i) => {
            const product = bySku.get(l.sku) ?? null;
            return {
              lineNo: i + 1,
              rawText: l.rawText ?? `${l.qty} x ${l.sku}`,
              productId: product?.id ?? null,
              qty: l.qty,
              unit: product?.unit ?? null,
              flags: checkLine({ product, skuGivenButUnknown: !product, qty: l.qty, unit: product?.unit ?? null }),
            };
          }),
        },
      },
    });
    await writeAudit(tx, {
      orderId: created.id,
      checkpoint: "CP1",
      actor: body.actor,
      type: "ORDER_CREATED",
      payload: { channel: body.channel, lineCount: body.lines.length },
    });

    // Country without CP1 (NO): nobody reviews, so a complete order is approved straight away.
    // Lines that cannot be picked keep it in DRAFT, where the flags show what is wrong.
    const config = await getConfig(tx, body.country);
    const row = await loadOrder(tx, created.id);
    if (!config.enabledCheckpoints.includes("CP1") && unpickableLines(row).length === 0) {
      await changeStatus(tx, created.id, "DRAFT", "APPROVED");
      await writeAudit(tx, {
        orderId: created.id,
        checkpoint: null,
        actor: body.actor,
        type: "ORDER_APPROVED",
        payload: { auto: true, reason: `CP1 disabled for ${body.country}`, connector: config.connector },
      });
      return loadOrder(tx, created.id);
    }
    return row;
  });

  // Auto-approved orders go to the country's ERP like human-approved ones (after the commit).
  if (order.status === "APPROVED") await exportOrder(order.id, body.actor);
  res.status(201).json(toOrder(order));
});
