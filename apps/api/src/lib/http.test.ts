import { test } from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import { ApiError } from "@agmd/shared";
import { z } from "zod";
import { HttpError, errorHandler, notFound, parse } from "./http";

/** Runs the error handler and returns what it sent. */
function handle(err: unknown) {
  const sent: { status?: number; body?: unknown } = {};
  const res = {
    status(code: number) {
      sent.status = code;
      return this;
    },
    json(body: unknown) {
      sent.body = body;
      return this;
    },
  } as unknown as Response;
  errorHandler(err, {} as Request, res, () => {});
  return sent;
}

test("parse returns the validated data, with schema defaults applied", () => {
  const schema = z.object({ qty: z.number(), note: z.string().default("none") });
  assert.deepEqual(parse(schema, { qty: 2 }), { qty: 2, note: "none" });
});

test("parse turns bad input into 400 VALIDATION_ERROR with the issues", () => {
  assert.throws(
    () => parse(z.object({ qty: z.number() }), { qty: "two" }),
    (err: unknown) => {
      assert.ok(err instanceof HttpError);
      assert.equal(err.status, 400);
      assert.equal(err.code, "VALIDATION_ERROR");
      assert.ok(Array.isArray(err.details));
      return true;
    },
  );
});

test("notFound names what is missing", () => {
  const err = notFound("Order");
  assert.equal(err.status, 404);
  assert.equal(err.code, "NOT_FOUND");
  assert.equal(err.message, "Order not found");
});

test("an HttpError leaves in the contract's error shape", () => {
  const { status, body } = handle(new HttpError(409, "INCOMPLETE_ORDER", "Short", { missing: [] }));
  assert.equal(status, 409);
  assert.deepEqual(body, { error: { code: "INCOMPLETE_ORDER", message: "Short", details: { missing: [] } } });
  assert.doesNotThrow(() => ApiError.parse(body));
});

test("a body that is not JSON answers 400", () => {
  const { status, body } = handle({ type: "entity.parse.failed" });
  assert.equal(status, 400);
  assert.equal((body as ApiError).error.code, "VALIDATION_ERROR");
});

test("an unexpected error answers 500 and does not leak its message", (t) => {
  t.mock.method(console, "error", () => {});
  const { status, body } = handle(new Error("password=secret in the connection string"));
  assert.equal(status, 500);
  assert.equal((body as ApiError).error.code, "INTERNAL");
  assert.ok(!JSON.stringify(body).includes("secret"));
});
