import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { CustomerLookup, type SourceMessage } from "@agmd/shared";
import { findCustomer, fromCsvExport, fromSalesforce, lookup, pickSite, type OrderKeys } from "./crm-salesforce-fake/directory";
import * as connector from "./crm-salesforce-fake/connector";
import { customerFor } from "./crm";

// Read-only CRM connector (D-029): Salesforce answer and customer list export, sender lookup, site choice.

const salesforce = fromSalesforce(JSON.parse(readFileSync(new URL("./crm-salesforce-fake/salesforce-contacts.json", import.meta.url), "utf8")));
const exported = fromCsvExport(readFileSync(new URL("./crm-salesforce-fake/customers-export.csv", import.meta.url), "utf8"));

const sms = (from: string, body: string): SourceMessage => ({ kind: "sms", from, sentAt: "2026-11-03T06:41:00.000Z", body });
const keys = (k: Partial<OrderKeys>): OrderKeys => ({ customerRef: null, deliveryAddress: null, source: sms("Unknown sender", ""), ...k });

// Erik's order in prisma/seed-demo.ts (ord_1042): the demo clip depends on this match.
const erik = keys({
  customerRef: "Erik Sandberg, Byggfirma Exempel AB",
  source: sms("Erik Sandberg", "Hej! Till bygget i Hammarby imorgon:\n20 säckar cement\nMvh Erik"),
});

test("Salesforce answer keeps only name, company, sites and the two lookup keys", () => {
  const e = salesforce.find((c) => c.name === "Erik Sandberg")!;
  assert.deepEqual(Object.keys(e).sort(), ["company", "email", "name", "phone", "sites"]);
  assert.equal(e.company, "Byggfirma Exempel AB");
  assert.equal(e.sites.length, 2);
});

test("customer list export gives the same customers and sites as Salesforce", () => {
  const withSites = salesforce.filter((c) => c.sites.length > 0);
  assert.deepEqual(exported, withSites);
});

test("export: quoted cells, BOM, CRLF and a missing column", () => {
  const csv = '﻿customer_name;company;email;phone;site_name;delivery_address\r\n"Ek; Jonas";"Bygg ""Nord"" AB";;;Lager;"Industrivägen 22, Täby"\r\n';
  assert.deepEqual(fromCsvExport(csv), [
    { name: "Ek; Jonas", company: 'Bygg "Nord" AB', email: null, phone: null, sites: [{ name: "Lager", address: "Industrivägen 22, Täby" }] },
  ]);
  assert.throws(() => fromCsvExport("customer_name;company\nErik;X\n"), /missing column\(s\): email, phone, site_name, delivery_address/);
});

test("seed Erik: Byggfirma Exempel AB, Hammarby Sjöstad named in his SMS", () => {
  const r = lookup(salesforce, erik, "SALESFORCE");
  assert.equal(r.matchedOn, "name");
  assert.equal(r.customer?.company, "Byggfirma Exempel AB");
  assert.equal(r.site?.name, "Hammarby Sjöstad");
  assert.equal(r.siteFrom, "message");
  assert.equal(CustomerLookup.safeParse(r).success, true);
});

test("the lookup result never carries e-mail or phone", () => {
  const r = lookup(salesforce, erik, "SALESFORCE");
  assert.doesNotMatch(JSON.stringify(r), /@|\+46/);
});

test("sender found by e-mail, phone, name with accents, or company with one contact", () => {
  const email = keys({ source: { kind: "email", from: "Sara <SARA@lindbygg.example>", subject: "x", sentAt: "2026-11-03T05:57:00.000Z", body: "" } });
  assert.equal(findCustomer(salesforce, email)?.matchedOn, "email");
  assert.equal(findCustomer(salesforce, email)?.entry.name, "Sara Lind");

  const phone = keys({ source: sms("070-000 03 03", "") });
  assert.equal(findCustomer(salesforce, phone)?.entry.name, "Mikael Berg");
  assert.equal(findCustomer(salesforce, phone)?.matchedOn, "phone");

  assert.equal(findCustomer(salesforce, keys({ customerRef: "petra nystrom" }))?.entry.name, "Petra Nyström");
  assert.equal(findCustomer(salesforce, keys({ customerRef: "Bygg & Montage Nord AB" }))?.matchedOn, "company");
});

test("unknown sender, first name only, or two customers with one name: not found", () => {
  assert.equal(findCustomer(salesforce, keys({ customerRef: "Anders Persson" })), null);
  assert.equal(findCustomer(salesforce, keys({ customerRef: "Erik" })), null);
  // Known company, unknown person: not Erik.
  assert.equal(findCustomer(salesforce, keys({ customerRef: "Per Lindqvist, Byggfirma Exempel AB", source: sms("Per Lindqvist", "") })), null);
  assert.equal(findCustomer(salesforce, keys({ customerRef: "Byggfirma Exempel AB", source: sms("Per Lindqvist", "") })), null);
  const twins = [...salesforce, { ...salesforce[0]!, company: "Annan Firma AB", email: null, phone: null }];
  assert.equal(findCustomer(twins, erik), null);
  const r = lookup(salesforce, keys({ customerRef: "Anders Persson" }), "SALESFORCE");
  assert.deepEqual(r, { source: "SALESFORCE", simulated: true, matchedOn: null, customer: null, site: null, siteFrom: null });
});

test("site: delivery address first, then a place in the message, then the only site", () => {
  const sites = salesforce.find((c) => c.name === "Erik Sandberg")!.sites;
  assert.deepEqual(pickSite(sites, keys({ deliveryAddress: "Storgatan 1, Stockholm" })), { site: sites[1], siteFrom: "address" });
  // The handwritten note in the clip writes the street without the district.
  assert.equal(pickSite(sites, keys({ deliveryAddress: "Exempelgatan 4, Hammarby" })).site?.name, "Hammarby Sjöstad");
  assert.deepEqual(pickSite(sites, keys({ source: sms("Erik", "20 säckar cement") })), { site: null, siteFrom: null });
  assert.equal(pickSite(sites, keys({ deliveryAddress: "Hammarby" })).site?.name, "Hammarby Sjöstad");
  const sara = salesforce.find((c) => c.name === "Sara Lind")!.sites;
  assert.deepEqual(pickSite(sara, keys({})), { site: sara[0], siteFrom: "only-site" });
  // An address that is none of the sites is not papered over with the only site on file.
  assert.deepEqual(pickSite(sara, keys({ deliveryAddress: "Storgatan 1, Stockholm" })), { site: null, siteFrom: null });
});

test("only Sweden has a CRM; the connector falls back to the export when Salesforce is down", () => {
  assert.equal(customerFor("DK", erik), null);
  assert.equal(customerFor("NO", erik), null);

  connector.resetDirectory();
  assert.equal(customerFor("SE", erik)?.source, "SALESFORCE");

  process.env.SIMULATED_SALESFORCE_DOWN = "1";
  connector.resetDirectory();
  const fallback = customerFor("SE", erik);
  assert.equal(fallback?.source, "CSV_EXPORT");
  assert.equal(fallback?.customer?.company, "Byggfirma Exempel AB");
  assert.equal(fallback?.site?.name, "Hammarby Sjöstad");
  delete process.env.SIMULATED_SALESFORCE_DOWN;

  process.env.CRM_SE_SOURCE = "csv-export";
  connector.resetDirectory();
  assert.equal(customerFor("SE", erik)?.source, "CSV_EXPORT");
  delete process.env.CRM_SE_SOURCE;
  connector.resetDirectory();
});

test("the CRM connector has no write path", async () => {
  const code = await readFile(new URL("./crm-salesforce-fake/connector.ts", import.meta.url), "utf8");
  assert.doesNotMatch(code, /writeFile|appendFile|fetch\(|method:\s*"(POST|PUT|PATCH|DELETE)"/);
  assert.deepEqual(Object.keys(connector).sort(), ["loadDirectory", "lookupSeCustomer", "resetDirectory"]);
});
