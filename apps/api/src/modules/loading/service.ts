import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import type { LoadingPhoto as LoadingPhotoRow } from "@prisma/client";
import type { Actor, LoadingPhoto } from "@agmd/shared";
import { prisma } from "../../lib/prisma";
import { HttpError } from "../../lib/http";
import { STORAGE_DIR, fileUrl } from "../../lib/storage";
import { writeAudit } from "../audit/service";
import { enabledCheckpoints, requireCheckpoint } from "../country-config/service";
import { changeStatus, loadOrder } from "../orders/service";
import { imageExtension, privacyProblem } from "./logic";

// Endpoint 13 of docs/api-contract.md (CP3). Decision: D-014.

export function toLoadingPhoto(p: LoadingPhotoRow): LoadingPhoto {
  return {
    id: p.id,
    orderId: p.orderId,
    url: fileUrl(p.filePath),
    blurred: p.blurred,
    facesDetected: p.facesDetected,
    actor: p.actor,
    createdAt: p.createdAt.toISOString(),
  };
}

export type PhotoInput = { file: Buffer; facesDetected: number; blurred: boolean; actor: Actor };

/** Stores the already-blurred pallet photo and sets the order to LOADED (one photo per order). */
export async function attachLoadingPhoto(orderId: string, input: PhotoInput): Promise<LoadingPhoto> {
  const problem = privacyProblem(input.facesDetected, input.blurred);
  if (problem) throw new HttpError(400, "VALIDATION_ERROR", problem, { facesDetected: input.facesDetected });
  const ext = imageExtension(input.file);
  if (!ext) throw new HttpError(400, "VALIDATION_ERROR", "Photo must be a JPEG, PNG or WebP image");

  let written: string | null = null;
  try {
    const outcome = await prisma.$transaction(async (tx): Promise<LoadingPhoto | HttpError> => {
      await tx.$queryRaw`SELECT id FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
      const order = await loadOrder(tx, orderId);
      await requireCheckpoint(tx, order.country, "CP3");

      // PICKED is the normal case; APPROVED only where the country has no picking checkpoint.
      const cp2 = (await enabledCheckpoints(tx, order.country)).includes("CP2");
      const ready = order.status === "PICKED" || (order.status === "APPROVED" && !cp2);
      if (!ready) {
        if (order.status !== "LOADED") {
          await writeAudit(tx, { orderId, checkpoint: "CP3", actor: input.actor, type: "LOAD_BLOCKED", payload: { status: order.status } });
        }
        return new HttpError(
          409,
          "INVALID_TRANSITION",
          order.status === "LOADED"
            ? "This order already has its loading photo"
            : `A loading photo needs a ${cp2 ? "PICKED" : "PICKED or APPROVED"} order (now ${order.status})`,
          { status: order.status },
        );
      }

      const relative = path.join("loading", `${orderId}-${Date.now()}.${ext}`);
      await mkdir(path.join(STORAGE_DIR, "loading"), { recursive: true });
      await writeFile(path.join(STORAGE_DIR, relative), input.file);
      written = relative;

      const photo = await tx.loadingPhoto.create({
        data: {
          orderId,
          filePath: relative,
          blurred: input.blurred,
          facesDetected: input.facesDetected,
          actor: input.actor.name,
        },
      });
      await changeStatus(tx, orderId, order.status, "LOADED");
      await writeAudit(tx, {
        orderId,
        checkpoint: "CP3",
        actor: input.actor,
        type: "PHOTO_ATTACHED",
        payload: {
          photoId: photo.id,
          url: fileUrl(relative),
          blurred: input.blurred,
          facesDetected: input.facesDetected,
          depot: order.depot,
        },
      });
      return toLoadingPhoto(photo);
    });
    // Thrown after the transaction so the LOAD_BLOCKED event is kept.
    if (outcome instanceof HttpError) throw outcome;
    return outcome;
  } catch (err) {
    if (written) await unlink(path.join(STORAGE_DIR, written)).catch(() => {}); // no orphan files
    throw err;
  }
}
