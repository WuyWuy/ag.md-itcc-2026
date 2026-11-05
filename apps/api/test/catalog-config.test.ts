// Endpoints 16-18: product search and country settings.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CountryConfig, DEFAULT_COUNTRY_CONFIGS, Product, catalogSe } from "@agmd/shared";
import { assertError, assertOk, get, maria, put, setConfig } from "./helpers";

test("products: search by SKU or name, in any case", async () => {
  const bySku = assertOk(await get("/api/products?q=cem-25"));
  for (const p of bySku) assert.doesNotThrow(() => Product.parse(p));
  assert.ok(bySku.some((p: { sku: string }) => p.sku === "CEM-25"));
  const byName = assertOk(await get("/api/products?q=FOGSKUM"));
  assert.ok(byName.some((p: { sku: string }) => p.sku === "FOG-PU-750"));
});

test("products: search by a word customers write", async () => {
  const withAlias = catalogSe.find((p) => p.aliases.some((a) => !p.nameSv.toLowerCase().includes(a) && !p.sku.toLowerCase().includes(a)))!;
  const alias = withAlias.aliases.find((a) => !withAlias.nameSv.toLowerCase().includes(a) && !withAlias.sku.toLowerCase().includes(a))!;
  const res = assertOk(await get(`/api/products?q=${encodeURIComponent(alias)}`));
  assert.ok(res.some((p: { sku: string }) => p.sku === withAlias.sku), alias);
});

test("products: at most 20 sorted by SKU; no match gives an empty list", async () => {
  const all = assertOk(await get("/api/products"));
  assert.equal(all.length, 20);
  const skus = all.map((p: { sku: string }) => p.sku);
  assert.deepEqual(skus, [...skus].sort());
  assert.deepEqual(assertOk(await get("/api/products?q=qqqzzz")), []);
});

test("country config: always SE, DK, NO with the roadmap defaults", async () => {
  const list = assertOk(await get("/api/country-config"));
  for (const c of list) assert.doesNotThrow(() => CountryConfig.parse(c));
  assert.deepEqual(list, DEFAULT_COUNTRY_CONFIGS);
});

test("country config: a change is saved, with duplicates removed and checkpoints in order", async () => {
  try {
    const res = assertOk(await put("/api/country-config/DK", { enabledCheckpoints: ["CP3", "CP1", "CP3"], connector: "NONE", aiEnabled: false, actor: maria }));
    assert.deepEqual(res, { country: "DK", enabledCheckpoints: ["CP1", "CP3"], connector: "NONE", aiEnabled: false });
    const saved = assertOk(await get("/api/country-config")).find((c: { country: string }) => c.country === "DK");
    assert.deepEqual(saved, res);
  } finally {
    await setConfig("DK", {});
  }
});

test("country config: bad requests answer 400 and change nothing", async () => {
  const good = { enabledCheckpoints: ["CP1"], connector: "NONE", aiEnabled: true, actor: maria };
  const bad: [string, string, object][] = [
    ["no checkpoints", "DK", { ...good, enabledCheckpoints: [] }],
    ["an unknown checkpoint", "DK", { ...good, enabledCheckpoints: ["CP9"] }],
    ["an unknown connector", "DK", { ...good, connector: "SAP" }],
    ["an unknown country", "FI", good],
    ["no actor", "DK", { enabledCheckpoints: ["CP1"], connector: "NONE", aiEnabled: true }],
  ];
  for (const [what, country, body] of bad) {
    const res = await put(`/api/country-config/${country}`, body);
    assert.equal(res.status, 400, what);
    assertError(res, 400, "VALIDATION_ERROR");
  }
  assert.deepEqual(assertOk(await get("/api/country-config")), DEFAULT_COUNTRY_CONFIGS);
});
