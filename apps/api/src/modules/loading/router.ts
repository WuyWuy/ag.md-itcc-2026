import { Router } from "express";
import multer from "multer";
import { Actor, LoadingPhotoFields } from "@agmd/shared";
import { HttpError, parse } from "../../lib/http";
import { MAX_PHOTO_BYTES } from "./logic";
import { attachLoadingPhoto } from "./service";

// Endpoint 13 of docs/api-contract.md. Mounted at /api/orders.
export const loadingRouter = Router();

// Kept in memory: the file is checked (type, privacy) before anything is written to disk.
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } });

function singleFile(field: string) {
  const handler = upload.single(field);
  return (req: Parameters<typeof handler>[0], res: Parameters<typeof handler>[1], next: (err?: unknown) => void) =>
    handler(req, res, (err?: unknown) => {
      if (err instanceof multer.MulterError) {
        const message =
          err.code === "LIMIT_FILE_SIZE" ? `Photo is larger than ${MAX_PHOTO_BYTES / 1024 / 1024} MB` : err.message;
        return next(new HttpError(400, "VALIDATION_ERROR", message, { code: err.code }));
      }
      next(err);
    });
}

function parseActor(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "VALIDATION_ERROR", "Field 'actor' must be JSON, e.g. {\"name\":\"Lars\",\"role\":\"LOADER\"}");
  }
  return parse(Actor, json);
}

loadingRouter.post("/:id/loading/photo", singleFile("file"), async (req, res) => {
  const fields = parse(LoadingPhotoFields, req.body);
  if (!req.file) throw new HttpError(400, "VALIDATION_ERROR", "Multipart field 'file' (the blurred photo) is missing");
  const photo = await attachLoadingPhoto(String(req.params.id), {
    file: req.file.buffer,
    facesDetected: fields.facesDetected,
    blurred: fields.blurred,
    actor: parseActor(fields.actor),
  });
  res.status(201).json(photo);
});
