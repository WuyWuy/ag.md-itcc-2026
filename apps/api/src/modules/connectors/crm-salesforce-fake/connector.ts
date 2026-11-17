import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { CustomerLookup } from "@agmd/shared";
import { fromCsvExport, fromSalesforce, lookup, type DirectoryEntry, type OrderKeys } from "./directory";

// SIMULATED Salesforce, Sweden's CRM after the move from Dynamics 365 (D-029). READ ONLY: this file has
// no function that writes to the CRM. The real connector would run one SOQL query on Contact over the
// Salesforce REST API with a read-only integration user, in an EU-hosted org.

const SALESFORCE_FILE = fileURLToPath(new URL("./salesforce-contacts.json", import.meta.url));
const EXPORT_FILE = fileURLToPath(new URL("./customers-export.csv", import.meta.url));

type Directory = { source: CustomerLookup["source"]; entries: DirectoryEntry[] };
let cached: Directory | null = null;

/**
 * Where customers come from. Salesforce by default; `CRM_SE_SOURCE=csv-export` uses the customer list file
 * instead (before the cutover). If Salesforce cannot be read (`SIMULATED_SALESFORCE_DOWN=1`, or a broken
 * answer), the export file is used, so a late CRM move never stops order intake.
 */
export function loadDirectory(): Directory {
  if (cached) return cached;
  const wantExport = process.env.CRM_SE_SOURCE === "csv-export";
  if (!wantExport) {
    try {
      if (process.env.SIMULATED_SALESFORCE_DOWN === "1") throw new Error("Salesforce is down (simulated)");
      cached = { source: "SALESFORCE", entries: fromSalesforce(JSON.parse(readFileSync(SALESFORCE_FILE, "utf8"))) };
      return cached;
    } catch (err) {
      console.warn(`CRM SE: Salesforce not readable (${err instanceof Error ? err.message : err}), using the customer list export`);
    }
  }
  cached = { source: "CSV_EXPORT", entries: fromCsvExport(readFileSync(EXPORT_FILE, "utf8")) };
  return cached;
}

/** Forget the loaded directory, so the next lookup reads the source again (tests switch sources). */
export function resetDirectory() {
  cached = null;
}

/** Looks up the sender of one Swedish order. Never throws: if both sources fail, the order shows "Unknown customer". */
export function lookupSeCustomer(keys: OrderKeys): CustomerLookup {
  try {
    const { source, entries } = loadDirectory();
    return lookup(entries, keys, source);
  } catch (err) {
    console.warn(`CRM SE: no customer directory (${err instanceof Error ? err.message : err})`);
    return { source: "CSV_EXPORT", simulated: true, matchedOn: null, customer: null, site: null, siteFrom: null };
  }
}
