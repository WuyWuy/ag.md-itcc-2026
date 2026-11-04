import type { Actor, ErpExport } from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { writeAudit } from "../audit/service";
import { getConfig } from "../country-config/service";
import { loadOrder } from "../orders/service";
import { toOrder } from "../orders/mapper";
import { exportToSeFile } from "./erp-se-file/connector";
import { exportToDkApi } from "./erp-dk-api/connector";

// One thin connector per country (V1 slide 6). Which one runs comes from the country config. Decision: D-015.

/**
 * Hands an APPROVED order to the country's simulated ERP. Runs after the approval is committed:
 * if the ERP fails, the approval stands (ERP_EXPORT_FAILED is audited and `error` is returned).
 */
export async function exportOrder(orderId: string, actor: Actor): Promise<ErpExport> {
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
      payload: { connector, simulated: true, reference: out.reference, url: out.url, lineCount: order.lines.length },
    });
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
    await writeAudit(prisma, {
      orderId,
      checkpoint: "CP1",
      actor,
      type: "ERP_EXPORT_FAILED",
      payload: { connector, simulated: true, error: result.error },
    });
  }
  return result;
}
