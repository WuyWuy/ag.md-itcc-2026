# crm-salesforce-fake

SIMULATED Salesforce, the CRM Sweden moves to from Dynamics 365 during the 3-month build (Round 3). CP1 uses it to show the order desk who sent an order: the customer's name, company, building site and delivery address. Decision: D-029.

## Read only

The connector only reads. It has no function that creates, updates or deletes anything in the CRM, and `crm.test.ts` checks that no write call appears in `connector.ts`. The real connector would run one SOQL query on `Contact` (with its `Account` and site records) over the Salesforce REST API, signed in as an integration user that has read access only.

## Data protection

- The real Salesforce org stores its data in the EU (EU-hosted instance). The app reads from it and keeps no copy: the lookup runs each time an order is read (`toOrder()` in `orders/mapper.ts`), and nothing from the CRM is saved on the order or in the audit log.
- Only four things leave the connector: name, company, sites and the delivery address of each site. E-mail and phone number are used to find the customer and are never returned to the web app.
- Every person, company, address, e-mail and phone number in the two data files is invented.

## Files

- `salesforce-contacts.json`: the simulated Salesforce, shaped like a SOQL answer (`records[]` of `Contact` with `Account.Name` and `Sites__r`). It holds Erik Sandberg (Byggfirma Exempel AB, two sites: Hammarby Sjöstad and Kontor Storgatan) and the other customers in `prisma/seed-demo.ts`. Anders Persson is left out on purpose, so `ord_1037` shows "Unknown customer".
- `customers-export.csv`: the customer list exported from the order system, one row per site, semicolon separated with a UTF-8 BOM (the same format as the SE ERP file). This is the fallback while Salesforce is not ready: if the CRM move runs late, CP1 reads this file and the pilot starts on time.
- `directory.ts`: pure functions. Reads both sources into one list, finds the sender and picks the site.
- `connector.ts`: loads the source once and answers lookups. Never throws.

## How a sender is found

In this order, using what the order already has (`Order.source.from` and `Order.customerRef`): e-mail address, phone number, full name (accents and case ignored), then company name when the order names no person. A first name alone, a person the CRM does not know at a known company, or two customers with the same name all give "Unknown customer". The review and approval work exactly as before in that case.

The site is the one whose street matches the order's delivery address, else a site named in the message ("Till bygget i Hammarby"), else the customer's only site. When the order gives an address that is none of the sites, no site is chosen and the screen says so. A person can copy the site address into an order that has none with one click, and that edit is audited like any other.

## Switches

| Variable | Effect |
|---|---|
| `CRM_SE_SOURCE=csv-export` | Read `customers-export.csv` instead of Salesforce (before the cutover). |
| `SIMULATED_SALESFORCE_DOWN=1` | Salesforce cannot be read, so the connector falls back to `customers-export.csv`. |

Both are read when the API starts. The screen labels the source: "Salesforce · simulated" or "Customer list export · simulated".
