import type { Country, CustomerLookup } from "@agmd/shared";
import { lookupSeCustomer } from "./crm-salesforce-fake/connector";
import type { OrderKeys } from "./crm-salesforce-fake/directory";

// Read-only CRM per country (D-029). Only Sweden has one in the pilot: Salesforce after the move from
// Dynamics 365. A country missing here has no CRM connected, and its orders carry `customer: null`.
const CRM_BY_COUNTRY: Partial<Record<Country, (keys: OrderKeys) => CustomerLookup>> = {
  SE: lookupSeCustomer,
};

/** Who sent the order and which site it goes to, read from the country's CRM. Never writes, never throws. */
export function customerFor(country: Country, keys: OrderKeys): CustomerLookup | null {
  return CRM_BY_COUNTRY[country]?.(keys) ?? null;
}
