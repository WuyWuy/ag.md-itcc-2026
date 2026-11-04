import type { Order } from "@agmd/shared";
import { buildDkPayload } from "./payload";

const TIMEOUT_MS = 5000;

/** Base URL of the (simulated) Danish ERP. Defaults to the fake one inside this server. */
export const dkErpBaseUrl = () =>
  process.env.ERP_DK_API_URL ?? `http://localhost:${process.env.PORT ?? 4000}/simulated/erp-dk`;

/** POSTs the order as JSON. Throws with a readable message when the ERP is down, slow or refuses. */
export async function exportToDkApi(order: Order, approvedBy: string, at: Date) {
  const url = `${dkErpBaseUrl()}/orders`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildDkPayload(order, approvedBy, at)),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const why = err instanceof Error && err.name === "TimeoutError" ? `no answer in ${TIMEOUT_MS / 1000} s` : "not reachable";
    throw new Error(`ERP Denmark ${why} (${url})`);
  }
  const body = (await res.json().catch(() => null)) as { erpOrderId?: string; error?: string } | null;
  if (!res.ok || !body?.erpOrderId) {
    throw new Error(`ERP Denmark answered ${res.status}${body?.error ? `: ${body.error}` : ""}`);
  }
  return { reference: body.erpOrderId, url: null };
}
