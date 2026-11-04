import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { Router } from "express";
import {
  IntakeImageFields,
  IntakeStructuredRequest,
  IntakeTextRequest,
  type Country,
  type SourceMessage,
} from "@agmd/shared";
import { HttpError, parse } from "../../lib/http";
import { STORAGE_DIR, fileUrl } from "../../lib/storage";
import { parseActor, singleFile } from "../../lib/upload";
import { readOrder } from "../ai-gateway/service";
import { saveAiDraft } from "./service";
import { prisma } from "../../lib/prisma";
import { writeAudit } from "../audit/service";
import { checkLine, checkOrder } from "../rules/service";
import { changeStatus, loadOrder, unpickableLines } from "../orders/service";
import { toOrder } from "../orders/mapper";
import { getConfig } from "../country-config/service";
import { exportOrder } from "../connectors";

// Endpoints 2–4 of docs/api-contract.md: AI intake of a photo or pasted text (CP1, the AI drafts and a
// human reviews), and structured webshop / EDI / manual orders that skip the AI.
export const intakeRouter = Router();

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const IMAGE_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
type ImageType = keyof typeof IMAGE_EXT;

/** Country with the AI switched off (NO by default): 503 AI_UNAVAILABLE, the UI offers manual entry. */
async function requireAi(country: Country) {
  if (!(await getConfig(prisma, country)).aiEnabled) {
    throw new HttpError(503, "AI_UNAVAILABLE", `AI is switched off for ${country}. Enter the order manually.`);
  }
}

intakeRouter.post("/text", async (req, res) => {
  const body = parse(IntakeTextRequest, req.body);
  await requireAi(body.country);
  const draft = await readOrder({ kind: "text", text: body.text }, body);

  const from = body.from ?? draft.customerRef ?? "Unknown sender";
  const sentAt = new Date().toISOString();
  const source: SourceMessage = body.subject
    ? { kind: "email", from, subject: body.subject, sentAt, body: body.text }
    : { kind: "sms", from, sentAt, body: body.text };
  const order = await saveAiDraft(draft, { ...body, source, sourceFile: null });
  res.status(201).json(toOrder(order));
});

intakeRouter.post("/image", singleFile("file", MAX_IMAGE_BYTES, "Image"), async (req, res) => {
  const fields = parse(IntakeImageFields, req.body);
  const actor = parseActor(fields.actor);
  const file = req.file;
  if (!file) throw new HttpError(400, "VALIDATION_ERROR", "Multipart field 'file' (the order photo) is missing");
  if (!(file.mimetype in IMAGE_EXT)) {
    throw new HttpError(400, "VALIDATION_ERROR", "Order photo must be JPEG, PNG or WebP", { type: file.mimetype });
  }
  const mimeType = file.mimetype as ImageType;
  await requireAi(fields.country);
  const draft = await readOrder({ kind: "image", bytes: file.buffer, mimeType }, fields);

  // Stored only after the AI read it, so failed reads leave no files behind.
  const relative = path.join("intake", `${randomUUID()}.${IMAGE_EXT[mimeType]}`);
  await mkdir(path.join(STORAGE_DIR, "intake"), { recursive: true });
  await writeFile(path.join(STORAGE_DIR, relative), file.buffer);
  const url = fileUrl(relative);

  const source: SourceMessage = {
    kind: "photo",
    from: fields.from ?? draft.customerRef ?? "Unknown sender",
    sentAt: new Date().toISOString(),
    url,
    fileName: file.originalname,
  };
  const order = await saveAiDraft(draft, { country: fields.country, depot: fields.depot, actor, source, sourceFile: url });
  res.status(201).json(toOrder(order));
});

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
