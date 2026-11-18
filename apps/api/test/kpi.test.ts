// Endpoint 15: the database is shared with the other test files, so every check compares before and after.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Kpi } from "@agmd/shared";
import { allCheckpointsOn, anna, assertError, assertOk, eanOf, get, johan, newApproved, newDraft, newPicked, patch, post, postPhoto, scan } from "./helpers";

// Sweden runs only CP1 in the Round 3 pilot. These tests pick and load Swedish orders.
allCheckpointsOn("SE");

const kpi = async (query = ""): Promise<Kpi> => assertOk(await get(`/api/kpi${query}`));
const blocked = (k: Kpi) => k.errorsBlockedByCheckpoint;

/** Runs `act` and checks how much each checkpoint count and `overrides` rose. */
async function expectRise(rise: { CP1?: number; CP2?: number; CP3?: number; overrides?: number }, act: () => Promise<unknown>, query = "") {
  const before = await kpi(query);
  await act();
  const after = await kpi(query);
  assert.equal(blocked(after).CP1 - blocked(before).CP1, rise.CP1 ?? 0, "CP1");
  assert.equal(blocked(after).CP2 - blocked(before).CP2, rise.CP2 ?? 0, "CP2");
  assert.equal(blocked(after).CP3 - blocked(before).CP3, rise.CP3 ?? 0, "CP3");
  assert.equal(after.overrides - before.overrides, rise.overrides ?? 0, "overrides");
}

test("the answer matches the contract, with every status and checkpoint present", async () => {
  const k = await kpi();
  assert.doesNotThrow(() => Kpi.parse(k));
  assert.equal(k.country, null);
  assert.deepEqual(Object.keys(k.ordersByStatus).sort(), ["APPROVED", "DRAFT", "LOADED", "PICKED", "PICKING", "REJECTED"]);
  assert.deepEqual(Object.keys(k.errorsBlockedByCheckpoint).sort(), ["CP1", "CP2", "CP3"]);
});

test("an unknown country answers 400", async () => {
  assertError(await get("/api/kpi?country=FI"), 400, "VALIDATION_ERROR");
});

test("CP1: a changed line counts once however often it is edited", async () => {
  const draft = await newDraft();
  const url = `/api/orders/${draft.id}/lines/${draft.lines[0].id}`;
  await expectRise({ CP1: 1 }, async () => {
    await patch(url, { qty: 5, actor: anna });
    await patch(url, { qty: 6, actor: anna });
  });
});

test("CP1: confirming a line, or changing it back, does not count", async () => {
  const draft = await newDraft();
  const [first, second] = draft.lines;
  await expectRise({}, async () => {
    await patch(`/api/orders/${draft.id}/lines/${first.id}`, { qty: first.qty, actor: anna });
    await patch(`/api/orders/${draft.id}/lines/${second.id}`, { qty: 9, actor: anna });
    await patch(`/api/orders/${draft.id}/lines/${second.id}`, { qty: second.qty, actor: anna });
  });
});

test("CP1: a rejected order counts", async () => {
  const draft = await newDraft();
  await expectRise({ CP1: 1 }, () => post(`/api/orders/${draft.id}/reject`, { actor: anna, reason: "Customer cancelled" }));
});

test("CP2: wrong and duplicate scans count; good scans do not", async () => {
  const order = await newApproved();
  await expectRise({}, () => scan(order.id, eanOf("CEM-25")));
  await expectRise({ CP2: 2 }, async () => {
    await scan(order.id, eanOf("TEJ-VAV-50"));
    await scan(order.id, eanOf("CEM-25"));
  });
});

test("CP2 and overrides: two blocked closes on one order count once, and the override counts once for several lines", async () => {
  const order = await newApproved();
  await scan(order.id, eanOf("CEM-25"));
  await expectRise({ CP2: 1 }, async () => {
    await post(`/api/orders/${order.id}/picking/close`, { actor: johan });
    await post(`/api/orders/${order.id}/picking/close`, { actor: johan });
  });
  await expectRise({ overrides: 1 }, () => post(`/api/orders/${order.id}/picking/close`, { actor: johan, override: { reason: "Out of stock at the depot" } }));
});

test("CP3: two refused photos on one order count once, and a good or a second photo does not count", async () => {
  const early = await newApproved();
  await expectRise({ CP3: 1 }, async () => {
    await postPhoto(early.id);
    await postPhoto(early.id);
  });
  const ready = await newPicked();
  await expectRise({}, async () => {
    await postPhoto(ready.id);
    await postPhoto(ready.id);
  });
});

test("the country filter counts only that country", async () => {
  const dk = await newDraft({ country: "DK" });
  const reject = () => post(`/api/orders/${dk.id}/reject`, { actor: anna, reason: "Customer cancelled" });
  const draftsBefore = (await kpi("?country=DK")).ordersByStatus;
  const before = { dk: await kpi("?country=DK"), se: await kpi("?country=SE"), all: await kpi() };
  await reject();
  const after = { dk: await kpi("?country=DK"), se: await kpi("?country=SE"), all: await kpi() };
  assert.equal(after.dk.country, "DK");
  assert.equal(blocked(after.dk).CP1 - blocked(before.dk).CP1, 1);
  assert.equal(blocked(after.se).CP1, blocked(before.se).CP1);
  assert.equal(blocked(after.all).CP1 - blocked(before.all).CP1, 1);
  assert.equal(after.dk.ordersByStatus.REJECTED - draftsBefore.REJECTED, 1);
  assert.equal(after.dk.ordersByStatus.DRAFT - draftsBefore.DRAFT, -1);
  assert.deepEqual(after.se.ordersByStatus, before.se.ordersByStatus);
});
