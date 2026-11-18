// Read-only CRM lookup (D-029): a Swedish order shows who sent it and which site it goes to, from the
// simulated Salesforce, every time it is read. An unknown sender never blocks the review.
import { test } from "node:test";
import assert from "node:assert/strict";
import { Order, OrderSummary } from "@agmd/shared";
import { anna, assertOk, get, newDraft, post, structured, timelineTypes } from "./helpers";

test("SE order from a known customer: company and site come back on the order and in the list", async () => {
  const order = await newDraft({ channel: "MANUAL", customerRef: "Erik Sandberg", deliveryAddress: "Exempelgatan 4, Hammarby" });
  assert.doesNotThrow(() => Order.parse(order));
  assert.equal(order.customer.source, "SALESFORCE");
  assert.equal(order.customer.simulated, true);
  assert.equal(order.customer.matchedOn, "name");
  assert.deepEqual(order.customer.customer, {
    name: "Erik Sandberg",
    company: "Byggfirma Exempel AB",
    sites: [
      { name: "Hammarby Sjöstad", address: "Exempelgatan 4, Hammarby Sjöstad, Stockholm" },
      { name: "Kontor Storgatan", address: "Storgatan 1, Stockholm" },
    ],
  });
  assert.equal(order.customer.site.name, "Hammarby Sjöstad");
  assert.equal(order.customer.siteFrom, "address");

  const row = assertOk(await get("/api/orders?country=SE")).find((o: { id: string }) => o.id === order.id);
  assert.doesNotThrow(() => OrderSummary.parse(row));
  assert.equal(row.customer.customer.company, "Byggfirma Exempel AB");
});

test("unknown sender: customer is null and the order is approved as before", async () => {
  const order = await newDraft({ channel: "MANUAL", customerRef: "Anders Persson" });
  assert.equal(order.customer.customer, null);
  assert.equal(order.customer.matchedOn, null);
  const approved = assertOk(await post(`/api/orders/${order.id}/approve`, { actor: anna }));
  assert.equal(approved.order.status, "APPROVED");
});

test("the lookup changes nothing: no audit event, no e-mail or phone in the answer", async () => {
  const order = await newDraft({ channel: "MANUAL", customerRef: "Sara Lind, Lind Bygg AB" });
  const before = await timelineTypes(order.id);
  const again = assertOk(await get(`/api/orders/${order.id}`));
  assert.equal(again.customer.customer.company, "Lind Bygg AB");
  assert.doesNotMatch(JSON.stringify(again.customer), /@|\+46/);
  assert.deepEqual(await timelineTypes(order.id), before);
});

test("DK has no CRM connected: customer is null", async () => {
  const order = assertOk(await post("/api/intake/structured", structured({ country: "DK", channel: "MANUAL", customerRef: "Erik Sandberg" })), 201);
  assert.equal(order.customer, null);
});

