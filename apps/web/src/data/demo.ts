import { catalogSe, type Country, type LineAiValue, type LineHumanValue, type Order, type OrderLine, type Product } from '@agmd/shared'

// Shared types and catalog helpers for the screens. Demo orders now live in the database:
// npm run db:seed:demo (apps/api/prisma/seed-demo.ts). Products come from the shared SE catalog (catalogSe).

// These shapes now live in @agmd/shared (the API returns them on Order / OrderLine).
export type { SourceMessage } from '@agmd/shared'
/** What the AI proposed for one line (OrderLine.aiValue). */
export type LineAi = LineAiValue
/** What a person changed (OrderLine.humanValue). */
export type LineHuman = LineHumanValue

export type DemoOrder = Order

export const DEPOTS: Record<Country, string> = {
  SE: 'Stockholm Nord',
  DK: 'Køge',
  NO: 'Drammen',
}

// Same products, SKUs and EANs as the API seed, so demo orders match what the backend returns and what gets printed for picking.
export const CATALOG: Product[] = catalogSe.map((p) => ({ id: `prod_${p.sku}`, ...p }))

export const productBySku = (sku: string | null) => CATALOG.find((p) => p.sku === sku) ?? null

export const lineAi = (l: OrderLine) => l.aiValue as LineAi | null
export const lineHuman = (l: OrderLine) => l.humanValue as LineHuman | null
