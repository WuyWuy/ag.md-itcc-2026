import { Router } from "express";
import { LoadingPhotoFields } from "@agmd/shared";
import { HttpError, parse } from "../../lib/http";
import { parseActor, singleFile } from "../../lib/upload";
import { MAX_PHOTO_BYTES } from "./logic";
import { attachLoadingPhoto } from "./service";

// Endpoint 13 of docs/api-contract.md. Mounted at /api/orders.
export const loadingRouter = Router();

loadingRouter.post("/:id/loading/photo", singleFile("file", MAX_PHOTO_BYTES, "Photo"), async (req, res) => {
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
