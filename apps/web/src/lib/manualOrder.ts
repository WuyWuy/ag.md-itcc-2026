// Turns the manual entry form into the fields of POST /api/intake/structured. No React here, so it can be unit tested.

export type ManualRow = { sku: string; qty: string }
export type ManualForm = { customer: string; date: string; address: string; rows: ManualRow[] }

export type ManualFields = {
  customerRef: string | null
  deliveryDate: string | null
  deliveryAddress: string | null
  lines: { sku: string; qty: number }[]
}

export const emptyRow = (): ManualRow => ({ sku: '', qty: '' })

const positiveInt = (s: string) => {
  const n = Number(s)
  return s.trim() !== '' && Number.isInteger(n) && n > 0 ? n : null
}

/**
 * The request fields, or null while the form cannot be sent: no complete line yet, or a half-filled line.
 * Blank rows are ignored. A product entered twice becomes one line, because picking counts per product.
 */
export function toManualFields(form: ManualForm): ManualFields | null {
  const quantities = new Map<string, number>()
  for (const row of form.rows) {
    if (!row.sku && !row.qty.trim()) continue
    const qty = positiveInt(row.qty)
    if (!row.sku || qty === null) return null
    quantities.set(row.sku, (quantities.get(row.sku) ?? 0) + qty)
  }
  if (quantities.size === 0) return null
  return {
    customerRef: form.customer.trim() || null,
    deliveryDate: form.date || null,
    deliveryAddress: form.address.trim() || null,
    lines: [...quantities].map(([sku, qty]) => ({ sku, qty })),
  }
}
