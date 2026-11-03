import type { ErrorRequestHandler } from "express";
import type { ApiErrorCode } from "@agmd/shared";
import { z } from "zod";

/** Throw this from any route or service; errorHandler turns it into the contract's error shape. */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: ApiErrorCode,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, "NOT_FOUND", `${what} not found`);

/** Validates a body/query with a Zod schema from @agmd/shared. Bad input -> 400 VALIDATION_ERROR. */
export function parse<S extends z.ZodType>(schema: S, data: unknown): z.output<S> {
  const result = schema.safeParse(data);
  if (!result.success) throw new HttpError(400, "VALIDATION_ERROR", "Invalid request", result.error.issues);
  return result.data;
}

/** Last middleware: every error leaves the API as { error: { code, message, details? } }. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  if (err?.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Body is not valid JSON" } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong on the server" } });
};
