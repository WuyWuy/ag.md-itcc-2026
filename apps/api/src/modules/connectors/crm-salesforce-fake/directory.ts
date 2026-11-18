import type { CrmCustomer, CustomerLookup, CustomerSite, SourceMessage } from "@agmd/shared";

// Pure functions of the read-only CRM connector (D-029): turn a Salesforce answer or the customer list
// export into one directory, then find who sent an order and which of their sites it goes to.
// Tested in crm.test.ts. Nothing here writes anywhere.

/** One customer as the connector keeps it in memory. email and phone are lookup keys only and never leave the connector. */
export type DirectoryEntry = CrmCustomer & { email: string | null; phone: string | null };

// ---------- Sources ----------

type SalesforceContact = {
  Name: string;
  Email?: string | null;
  MobilePhone?: string | null;
  Account?: { Name?: string | null } | null;
  Sites__r?: { records?: { Name: string; Delivery_Address__c?: string | null }[] } | null;
};

/** Salesforce REST answer to the Contact query. Only name, company, sites and the two lookup keys are kept. */
export function fromSalesforce(answer: { records: SalesforceContact[] }): DirectoryEntry[] {
  return answer.records.map((c) => ({
    name: c.Name,
    company: c.Account?.Name ?? null,
    email: c.Email ?? null,
    phone: c.MobilePhone ?? null,
    sites: (c.Sites__r?.records ?? [])
      .filter((s) => s.Delivery_Address__c)
      .map((s) => ({ name: s.Name, address: s.Delivery_Address__c! })),
  }));
}

export const EXPORT_COLUMNS = ["customer_name", "company", "email", "phone", "site_name", "delivery_address"] as const;

/** Splits one semicolon CSV line; a quoted cell may hold ; and doubled quotes. */
function csvCells(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') (cell += '"'), i++;
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ";") cells.push(cell), (cell = "");
    else cell += ch;
  }
  cells.push(cell);
  return cells.map((c) => c.trim());
}

/**
 * The customer list export (semicolon CSV, one row per site, same format as the SE ERP file), used while
 * Salesforce is not ready. Rows of the same customer are merged. Throws when a column is missing.
 */
export function fromCsvExport(text: string): DirectoryEntry[] {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const header = csvCells(lines[0] ?? "");
  const col = Object.fromEntries(EXPORT_COLUMNS.map((c) => [c, header.indexOf(c)])) as Record<(typeof EXPORT_COLUMNS)[number], number>;
  const missing = EXPORT_COLUMNS.filter((c) => col[c] < 0);
  if (missing.length) throw new Error(`Customer export is missing column(s): ${missing.join(", ")}`);

  const byKey = new Map<string, DirectoryEntry>();
  for (const line of lines.slice(1)) {
    const cells = csvCells(line);
    const get = (c: (typeof EXPORT_COLUMNS)[number]) => cells[col[c]] || null;
    const name = get("customer_name");
    if (!name) continue;
    const key = `${norm(name)}|${norm(get("company") ?? "")}`;
    const entry = byKey.get(key) ?? { name, company: get("company"), email: get("email"), phone: get("phone"), sites: [] };
    const address = get("delivery_address");
    if (address) entry.sites.push({ name: get("site_name") ?? address, address });
    byKey.set(key, entry);
  }
  return [...byKey.values()];
}

// ---------- Lookup ----------

/** Lower case, no accents (å -> a), only letters, digits and single spaces. */
export function norm(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Swedish mobile numbers in any spelling (+46 70..., 070-...) compare equal. */
export function normPhone(s: string): string {
  const digits = s.replace(/\D/g, "");
  if (digits.startsWith("46")) return digits.slice(2);
  if (digits.startsWith("0")) return digits.slice(1);
  return digits;
}

/** What the order already knows about its sender. */
export type OrderKeys = {
  customerRef: string | null;
  deliveryAddress: string | null;
  source: SourceMessage;
};

const one = <T>(list: T[]): T | null => (list.length === 1 ? list[0]! : null);

/**
 * Finds the sender: e-mail address, then phone number, then full name, then company name (only when one
 * customer works there). Two customers with the same name count as not found, so the screen never shows
 * the wrong company.
 */
export function findCustomer(directory: DirectoryEntry[], keys: OrderKeys) {
  const from = keys.source.kind === "structured" ? "" : keys.source.from;
  const text = `${from} ${keys.customerRef ?? ""}`;

  const email = text.match(/[^\s<>,;]+@[^\s<>,;]+/)?.[0]?.toLowerCase();
  if (email) {
    const hit = one(directory.filter((c) => c.email?.toLowerCase() === email));
    if (hit) return { entry: hit, matchedOn: "email" as const };
  }

  const phone = text.match(/\+?\d[\d\s-]{6,}\d/)?.[0];
  if (phone) {
    const hit = one(directory.filter((c) => c.phone && normPhone(c.phone) === normPhone(phone)));
    if (hit) return { entry: hit, matchedOn: "phone" as const };
  }

  // "Erik Sandberg, Byggfirma Exempel AB" -> name "Erik Sandberg"; "Sara Lind <sara@...>" -> "Sara Lind".
  const parts = (keys.customerRef ?? "").split(",").map((p) => norm(p)).filter(Boolean);
  const names = new Set([...parts, norm(from.replace(/<.*>/, ""))].filter(Boolean));
  const byName = directory.filter((c) => names.has(norm(c.name)));
  if (byName.length === 1) return { entry: byName[0]!, matchedOn: "name" as const };
  if (byName.length > 1) return null;

  // A company alone ("Bygg & Montage Nord AB") is enough. A person we do not know at a company we do
  // ("Per Lindqvist, Byggfirma Exempel AB") is not: the screen would show someone else's name.
  const fromName = norm(from.replace(/<.*>/, ""));
  const namesPerson = parts.length > 1 || (fromName !== "" && fromName !== "unknown sender" && fromName !== parts[0]);
  if (namesPerson) return null;
  const byCompany = directory.filter((c) => c.company && names.has(norm(c.company)));
  if (byCompany.length === 1) return { entry: byCompany[0]!, matchedOn: "company" as const };
  return null;
}

/** "Exempelgatan 4, Hammarby Sjöstad" -> "exempelgatan 4" */
const street = (address: string) => norm(address.split(",")[0] ?? "");

/** Words in a site name long enough to mean a place ("Hammarby" from "Hammarby Sjöstad"). */
const placeWords = (site: CustomerSite) => norm(site.name).split(" ").filter((w) => w.length >= 5);

/**
 * Which site the order goes to: the delivery address the order gives, else a site named in the message
 * ("Till bygget i Hammarby"), else the customer's only site. null when the order does not make it clear,
 * and when the order gives an address that is none of the sites (the screen then says so).
 */
export function pickSite(sites: CustomerSite[], keys: OrderKeys): Pick<CustomerLookup, "site" | "siteFrom"> {
  const names = (said: string) =>
    one(sites.filter((s) => said.includes(` ${street(s.address)} `) || placeWords(s).some((w) => said.includes(` ${w}`))));
  if (keys.deliveryAddress) {
    const hit = one(sites.filter((s) => street(s.address) === street(keys.deliveryAddress!))) ?? names(` ${norm(keys.deliveryAddress)} `);
    return hit ? { site: hit, siteFrom: "address" } : { site: null, siteFrom: null };
  }
  const message = keys.source.kind === "sms" || keys.source.kind === "email" ? norm(keys.source.body) : "";
  const named = names(` ${message} `);
  if (named) return { site: named, siteFrom: "message" };
  const only = one(sites);
  if (only) return { site: only, siteFrom: "only-site" };
  return { site: null, siteFrom: null };
}

/** The whole lookup, as the API returns it. Only name, company and sites leave the connector. */
export function lookup(directory: DirectoryEntry[], keys: OrderKeys, source: CustomerLookup["source"]): CustomerLookup {
  const found = findCustomer(directory, keys);
  if (!found) return { source, simulated: true, matchedOn: null, customer: null, site: null, siteFrom: null };
  const { name, company, sites } = found.entry;
  return { source, simulated: true, matchedOn: found.matchedOn, customer: { name, company, sites }, ...pickSite(sites, keys) };
}
