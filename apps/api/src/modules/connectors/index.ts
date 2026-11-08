import type { Actor, ErpExport } from "@agmd/shared";
import { HttpError } from "../../lib/http";
import { prisma } from "../../lib/prisma";
import { writeAudit } from "../audit/service";
import { getConfig } from "../country-config/service";
import { loadOrder } from "../orders/service";
import { toOrder } from "../orders/mapper";
import { exportToSeFile } from "./erp-se-file/connector";
import { exportToDkApi } from "./erp-dk-api/connector";

// One thin connector per country (V1 slide 6). Which one runs comes from the country config. Decisions: D-015, D-028.

/**
 * Hands an APPROVED order to the country's simulated ERP. Runs after the approval is committed:
 * if the ERP fails, the approval stands (ERP_EXPORT_FAILED is audited and `error` is returned).
 * `retry` marks a manual resend (POST /api/orders/:id/export) in the audit payload.
 */
export async function exportOrder(orderId: string, actor: Actor, { retry = false } = {}): Promise<ErpExport> {
  const order = toOrder(await loadOrder(prisma, orderId));
  const { connector } = await getConfig(prisma, order.country);
  const result: ErpExport = { connector, simulated: true, reference: null, url: null, error: null };
  if (connector === "NONE") return result;

  const at = new Date();
  try {
    const out =
      connector === "ERP_SE_FILE"
        ? await exportToSeFile(order, actor.name, at)
        : await exportToDkApi(order, actor.name, at);
    Object.assign(result, out);
    await writeAudit(prisma, {
      orderId,
      checkpoint: "CP1",
      actor,
      type: "ERP_EXPORTED",
      payload: { connector, simulated: true, reference: out.reference, url: out.url, lineCount: order.lines.length, retry },
    });
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    await writeAudit(prisma, {
      orderId,
      checkpoint: "CP1",
      actor,
      type: "ERP_EXPORT_FAILED",
      payload: { connector, simulated: true, error: result.error, retry },
    });
  }
  return result;
}

/**
 * Sends an approved order to the ERP again, only when its last export failed (D-028).
 * A DRAFT or REJECTED order was never exported (409 INVALID_TRANSITION); an order whose last export worked,
 * or that was never exported, has nothing to retry (409 NOTHING_TO_RETRY), so the ERP never gets a second copy.
 */
export async function retryExport(orderId: string, actor: Actor): Promise<ErpExport> {
  const order = await loadOrder(prisma, orderId);
  if (order.status === "DRAFT" || order.status === "REJECTED") {
    throw new HttpError(409, "INVALID_TRANSITION", "Only an approved order can be sent to the ERP");
  }
  const last = await prisma.auditEvent.findFirst({
    where: { orderId, type: { in: ["ERP_EXPORTED", "ERP_EXPORT_FAILED"] } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  if (last?.type !== "ERP_EXPORT_FAILED") {
    throw new HttpError(409, "NOTHING_TO_RETRY", "The order's last ERP export did not fail, so there is nothing to send again");
  }
  return exportOrder(orderId, actor, { retry: true });
}
