import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readdir } from "node:fs/promises";
import { after, before } from "node:test";
import path from "node:path";
import { DEFAULT_COUNTRY_CONFIGS, catalogSe, type Country, type CountryConfig } from "@agmd/shared";
import type { ModelMode } from "./fake-model";

function required(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. Run these tests with: npm run test:api`);
  return value;
}

export const API = required("API_URL");
const MODEL = required("MODEL_URL");
export const STORAGE = required("STORAGE_DIR");

export const anna = { name: "Anna", role: "ORDER_DESK" };
export const johan = { name: "Johan", role: "PICKER" };
export const lars = { name: "Lars", role: "LOADER" };
export const maria = { name: "Maria", role: "SUPERVISOR" };

export const DEPOT: Record<Country, string> = { SE: "Stockholm Nord", DK: "Køge", NO: "Drammen" };

export type Res = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any

export async function call(method: string, url: string, body?: unknown): Promise<Res> {
  const res = await fetch(API + url, {
    method,
    headers: body === undefined ? undefined : { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

export const get = (url: string) => call("GET", url);
export const post = (url: string, body?: unknown) => call("POST", url, body);
export const patch = (url: string, body?: unknown) => call("PATCH", url, body);
export const put = (url: string, body?: unknown) => call("PUT", url, body);

/** Every failure must leave in the contract's shape: { error: { code, message } }. */
export function assertError(res: Res, status: number, code: string) {
  assert.equal(res.status, status, JSON.stringify(res.body));
  assert.equal(res.body?.error?.code, code);
  assert.equal(typeof res.body.error.message, "string");
}

export function assertOk(res: Res, status = 200) {
  assert.equal(res.status, status, JSON.stringify(res.body));
  return res.body;
}

export const eanOf = (sku: string) => catalogSe.find((p) => p.sku === sku)!.ean!;
export const timelineTypes = async (id: string): Promise<string[]> =>
  assertOk(await get(`/api/orders/${id}/timeline`)).map((e: { type: string }) => e.type);

// ---------- Orders ----------

export const cement = { sku: "CEM-25", qty: 2 };
export const foam = { sku: "FOG-PU-750", qty: 1 };

export const structured = (over: Record<string, unknown> = {}) => {
  const country = (over.country as Country | undefined) ?? "SE";
  return {
    channel: "WEBSHOP",
    country,
    depot: DEPOT[country],
    customerRef: "Bygg & Montage Nord AB",
    deliveryDate: "2099-01-15",
    deliveryAddress: "Storgatan 1, Stockholm",
    lines: [cement, foam],
    actor: anna,
    ...over,
  };
};

export const newDraft = async (over: Record<string, unknown> = {}) => assertOk(await post("/api/intake/structured", structured(over)), 201);

export const newApproved = async (over: Record<string, unknown> = {}) => {
  const draft = await newDraft(over);
  return assertOk(await post(`/api/orders/${draft.id}/approve`, { actor: anna })).order;
};

export const scan = (id: string, code: string) => post(`/api/orders/${id}/scans`, { code, actor: johan });

/** An SE order that has been picked in full (one line, one unit). */
export async function newPicked() {
  const order = await newApproved({ lines: [{ sku: "CEM-25", qty: 1 }] });
  assert.equal((await scan(order.id, eanOf("CEM-25"))).body.result, "OK");
  return assertOk(await post(`/api/orders/${order.id}/picking/close`, { actor: johan }));
}

// ---------- Photos ----------

// A valid 1x1 PNG, with random bytes after it so the replay cache never sees the same file twice.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
export const png = () => Buffer.concat([PNG, randomBytes(8)]);

export async function postForm(url: string, fields: Record<string, string>, file?: { bytes: Buffer; type: string; name: string }): Promise<Res> {
  const form = new FormData();
  if (file) form.append("file", new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  const res = await fetch(API + url, { method: "POST", body: form });
  return { status: res.status, body: await res.json() };
}

export const pngFile = () => ({ bytes: png(), type: "image/png", name: "photo.png" });
export const photoFields = { actor: JSON.stringify(lars), facesDetected: "0", blurred: "true" };
export const postPhoto = (id: string, fields: Record<string, string> = {}, file: { bytes: Buffer; type: string; name: string } | undefined = pngFile()) =>
  postForm(`/api/orders/${id}/loading/photo`, { ...photoFields, ...fields }, file);

export async function filesIn(folder: string) {
  return readdir(path.join(STORAGE, folder)).catch(() => [] as string[]);
}

// ---------- Country settings ----------

const defaultOf = (country: Country) => DEFAULT_COUNTRY_CONFIGS.find((c) => c.country === country)!;

export async function setConfig(country: Country, change: Partial<CountryConfig>) {
  const { country: _, ...rest } = { ...defaultOf(country), ...change };
  return assertOk(await put(`/api/country-config/${country}`, { ...rest, actor: maria }));
}

/** Runs `fn` with changed settings for a country, then puts back what was there before, even if `fn` fails. */
export async function withConfig(country: Country, change: Partial<CountryConfig>, fn: () => Promise<void>) {
  const previous = (assertOk(await get("/api/country-config")) as CountryConfig[]).find((c) => c.country === country)!;
  await setConfig(country, change);
  try {
    await fn();
  } finally {
    await setConfig(country, previous);
  }
}

/**
 * The Round 3 pilot runs only CP1 in Sweden, while CP2 and CP3 stay in the code for phase 2.
 * A test file that picks or loads Swedish orders calls this at the top: all three checkpoints
 * are on while the file runs, and the defaults come back after it.
 */
export function allCheckpointsOn(country: Country) {
  before(() => setConfig(country, { enabledCheckpoints: ["CP1", "CP2", "CP3"] }));
  after(() => setConfig(country, {}));
}

// ---------- Fake model ----------

export async function setModel(mode: ModelMode, answers: { read?: unknown; pick?: unknown } = {}) {
  const res = await fetch(`${MODEL}/__control`, { method: "POST", body: JSON.stringify({ mode, ...answers }) });
  assert.equal(res.status, 200);
}

/** Calls since the last setModel, by name: "cp1_read" and "cp1_pick". */
export async function modelCalls(): Promise<string[]> {
  const res = await fetch(`${MODEL}/__control`);
  return ((await res.json()) as { calls: string[] }).calls;
}

type ReadLine = { text: string; qty: number | null; unit?: string | null };

/** The answer of the READ step, in the shape packages/ai validates. */
export const readAnswer = (lines: ReadLine[], over: Record<string, unknown> = {}) => ({
  kundnr: null,
  customer_name: "Bygg AB",
  contact_name: "Erik",
  delivery_address: "Storgatan 1",
  delivery_date_raw: "15 januari",
  delivery_date: "2099-01-15",
  time_window_raw: null,
  time_window: null,
  time_window_from: null,
  time_window_to: null,
  notes: null,
  order_flags: [],
  order_flag_notes: [],
  photo_blurry: false,
  lines: lines.map((l, i) => ({
    line_no: i + 1,
    raw_line: `${l.qty} ${l.text}`,
    product_text: l.text,
    quantity: l.qty,
    unit_raw: l.unit ?? null,
    flags: [],
    flag_notes: [],
  })),
  ...over,
});

/** A message never seen before, so the replay cache cannot answer it. */
export const newMessage = () => `20 säckar cement ${randomUUID()}`;
