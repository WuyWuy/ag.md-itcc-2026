import type { Actor, Country, DraftOrder, LineAiValue, SourceMessage } from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { writeAudit } from "../audit/service";
import { checkLine, checkOrder, dropRedundantQtyFlags, mergeFlags } from "../rules/service";
import { loadOrder } from "../orders/service";

// Turns the AI's draft into a stored DRAFT order. The AI never approves: every AI order waits for a
// human at CP1. The API's hard rules run again on top of the AI's own flags (same rules as webshop orders).

export async function saveAiDraft(
  draft: DraftOrder,
  meta: { country: Country; depot: string; source: SourceMessage; sourceFile: string | null; actor: Actor },
) {
  return prisma.$transaction(async (tx) => {
    const skus = draft.lines.map((l) => l.matchedSku).filter((s): s is string => s !== null);
    const bySku = new Map((await tx.product.findMany({ where: { sku: { in: skus } } })).map((p) => [p.sku, p]));

    const order = await tx.order.create({
      data: {
        country: meta.country,
        depot: meta.depot,
        channel: draft.channel,
        customerRef: draft.customerRef,
        deliveryDate: draft.deliveryDate ? new Date(`${draft.deliveryDate}T00:00:00Z`) : null,
        deliveryTimeFrom: draft.deliveryTimeFrom,
        deliveryTimeTo: draft.deliveryTimeTo,
        deliveryAddress: draft.deliveryAddress,
        sourceFile: meta.sourceFile,
        source: meta.source,
        flags: mergeFlags(draft.flags, checkOrder(draft)),
        lines: {
          create: draft.lines.map((l) => {
            const product = l.matchedSku ? (bySku.get(l.matchedSku) ?? null) : null;
            const unit = l.unit ?? product?.unit ?? null;
            const aiValue: LineAiValue = { description: l.description, candidates: l.candidates, matchedSku: l.matchedSku };
            return {
              lineNo: l.lineNo,
              rawText: l.rawText,
              productId: product?.id ?? null,
              qty: l.qty,
              unit,
              flags: dropRedundantQtyFlags(mergeFlags(l.flags, checkLine({ product, skuGivenButUnknown: false, qty: l.qty, unit }))),
              aiValue,
            };
          }),
        },
        aiRuns: draft.ai
          ? {
              create: {
                promptVersion: draft.ai.promptVersion,
                model: draft.ai.model,
                inputHash: draft.ai.inputHash,
                latencyMs: draft.ai.latencyMs,
                valid: true,
                replayed: draft.ai.replayed,
              },
            }
          : undefined,
      },
    });

    await writeAudit(tx, {
      orderId: order.id,
      checkpoint: "CP1",
      actor: meta.actor,
      type: "ORDER_CREATED",
      payload: { channel: draft.channel, lineCount: draft.lines.length },
    });
    const saved = await loadOrder(tx, order.id);
    await writeAudit(tx, {
      orderId: order.id,
      checkpoint: "CP1",
      actor: meta.actor,
      type: "AI_EXTRACTED",
      payload: {
        promptVersion: draft.ai?.promptVersion ?? null,
        model: draft.ai?.model ?? null,
        latencyMs: draft.ai?.latencyMs ?? null,
        replayed: draft.ai?.replayed ?? false,
        lines: saved.lines.length,
        needsReview: saved.lines.filter((l) => l.flags.length > 0).length,
        orderFlags: saved.flags,
      },
    });
    return saved;
  });
}
