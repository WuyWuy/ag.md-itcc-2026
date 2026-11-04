import { test } from "node:test";
import assert from "node:assert/strict";
import { mockOrder, type Order } from "@agmd/shared";
import { buildSeCsv, csvCell, seCsvFileName, CSV_COLUMNS } from "./erp-se-file/csv";
import { buildDkPayload, DkErpOrder } from "./erp-dk-api/payload";
import { normalizeCheckpoints } from "../country-config/service";

const at = new Date("2026-11-04T10:42:00.000Z");
// mockOrder has lines without product/qty (it is a DRAFT); keep only the approvable ones.
const order: Order = {
  ...mockOrder,
  customerRef: 'Erik; "Bygg AB"',
  lines: mockOrder.lines.filter((l) => l.product && l.qty),
};

test("csv cells: quote only when needed, empty for null", () => {
  assert.equal(csvCell("Cement 25 kg"), "Cement 25 kg");
  assert.equal(csvCell('Erik; "Bygg AB"'), '"Erik; ""Bygg AB"""');
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(20), "20");
});

test("SE CSV: BOM, header, one row per line, CRLF", () => {
  const csv = buildSeCsv(order, "Anna", at);
  assert.ok(csv.startsWith("﻿"));
  const rows = csv.slice(1).split("\r\n").filter(Boolean);
  assert.equal(rows[0], CSV_COLUMNS.join(";"));
  assert.equal(rows.length, order.lines.length + 1);
  const first = order.lines[0]!;
  assert.ok(rows[1]!.startsWith(`${order.id};${first.lineNo};${first.product!.sku};`));
  assert.ok(rows[1]!.includes(';"Erik; ""Bygg AB""";'));
  assert.ok(rows[1]!.endsWith(";Anna;2026-11-04T10:42:00.000Z"));
});

test("SE CSV file name sorts by export time", () => {
  assert.equal(seCsvFileName("abc", at), "SE_20261104-104200_abc.csv");
});

test("DK payload passes the simulated ERP's own schema", () => {
  const payload = buildDkPayload(order, "Anna", at);
  assert.equal(DkErpOrder.safeParse(payload).success, true);
  assert.equal(payload.externalRef, order.id);
  assert.equal(payload.lines.length, order.lines.length);
});

test("checkpoints are de-duplicated and kept in CP1, CP2, CP3 order", () => {
  assert.deepEqual(normalizeCheckpoints(["CP3", "CP1", "CP3"]), ["CP1", "CP3"]);
});

test("DK connector: unreachable ERP gives a readable error (approval is not undone)", async () => {
  process.env.ERP_DK_API_URL = "http://127.0.0.1:9/simulated/erp-dk"; // nothing listens on port 9
  const { exportToDkApi } = await import("./erp-dk-api/connector");
  await assert.rejects(exportToDkApi(order, "Anna", at), /ERP Denmark not reachable/);
  delete process.env.ERP_DK_API_URL;
});
