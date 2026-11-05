import { test } from "node:test";
import assert from "node:assert/strict";
import { API_VERSION } from "@agmd/shared";
import { API, assertError, assertOk, get } from "./helpers";

test("GET /health: the API is up and reaches the database", async () => {
  assert.deepEqual(assertOk(await get("/health")), { ok: true, db: "up", apiVersion: API_VERSION });
});

test("an unknown /api route answers in the contract's error shape", async () => {
  assertError(await get("/api/nothing-here"), 404, "NOT_FOUND");
});

test("a body that is not JSON answers 400", async () => {
  const res = await fetch(`${API}/api/intake/text`, { method: "POST", headers: { "content-type": "application/json" }, body: "{not json" });
  assertError({ status: res.status, body: await res.json() }, 400, "VALIDATION_ERROR");
});

test("/files: a missing file answers 404, and files outside the folder cannot be read", async () => {
  assert.equal((await fetch(`${API}/files/nothing.png`)).status, 404);
  assert.equal((await fetch(`${API}/files/..%2f..%2fpackage.json`)).status, 404);
});
