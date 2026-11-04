import type { NextFunction, Request, Response } from "express";
import multer from "multer";
import { Actor } from "@agmd/shared";
import { HttpError, parse } from "./http";

/**
 * Multipart middleware for one file in `field`, kept in memory (checked before anything is written to disk).
 * Too large / extra files -> 400 VALIDATION_ERROR in the contract's error shape.
 */
export function singleFile(field: string, maxBytes: number, what = "File") {
  const handler = multer({ storage: multer.memoryStorage(), limits: { fileSize: maxBytes, files: 1 } }).single(field);
  return (req: Request, res: Response, next: NextFunction) =>
    handler(req, res, (err?: unknown) => {
      if (err instanceof multer.MulterError) {
        const message = err.code === "LIMIT_FILE_SIZE" ? `${what} is larger than ${maxBytes / 1024 / 1024} MB` : err.message;
        return next(new HttpError(400, "VALIDATION_ERROR", message, { code: err.code }));
      }
      next(err);
    });
}

/** Multipart fields are strings, so the actor arrives as JSON text. */
export function parseActor(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "VALIDATION_ERROR", "Field 'actor' must be JSON, e.g. {\"name\":\"Anna\",\"role\":\"ORDER_DESK\"}");
  }
  return parse(Actor, json);
}
