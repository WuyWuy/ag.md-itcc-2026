import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, Sheet, showToast } from '../components/ui'
import { CATALOG } from '../data/demo'
import { actions } from '../data/store'
import { useT } from '../lib/i18n'
import { emptyRow, toManualFields, type ManualRow } from '../lib/manualOrder'

const FIELD =
  'h-10 w-full min-w-0 rounded-[var(--radius-inner)] bg-sheet px-3 shadow-[0_0_0_1px_var(--color-edge)] outline-none focus-visible:shadow-[0_0_0_2px_var(--color-ink)] focus-visible:outline-none'

/** The order desk types an order in when the AI is switched off or could not read a message. */
export function ManualEntry({ note, message, onCancel }: { note: string; message?: string | null; onCancel?: () => void }) {
  const t = useT()
  const [customer, setCustomer] = useState('')
  const [date, setDate] = useState('')
  const [address, setAddress] = useState('')
  const [rows, setRows] = useState<ManualRow[]>([emptyRow()])
  const [saving, setSaving] = useState(false)

  const fields = toManualFields({ customer, date, address, rows })
  const setRow = (i: number, change: Partial<ManualRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...change } : r)))

  const submit = async () => {
    if (!fields || saving) return
    setSaving(true)
    const order = await actions.manualOrder(fields)
    setSaving(false)
    if (!order) return // the store has shown the error; the form keeps what was typed
    showToast(order.status === 'APPROVED' ? t.manualSentToPicking : t.manualCreated)
    setCustomer('')
    setDate('')
    setAddress('')
    setRows([emptyRow()])
    onCancel?.()
  }

  return (
    <Sheet className="mt-6 p-5" aria-label={t.manualTitle}>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
      >
        <div>
          <h2 className="font-medium">{t.manualTitle}</h2>
          <p className="mt-0.5 text-sm text-ink-2">{note}</p>
        </div>

        {message && (
          <blockquote className="max-h-40 overflow-auto rounded-[var(--radius-inner)] bg-ground px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap">
            {message}
          </blockquote>
        )}

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_minmax(0,1fr)]">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm text-ink-2">{t.manualCustomer}</span>
            <input value={customer} onChange={(e) => setCustomer(e.target.value)} className={FIELD} />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm text-ink-2">{t.deliveryDate}</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={FIELD} />
          </label>
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-sm text-ink-2">{t.deliveryAddress}</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder={t.streetArea} className={FIELD} />
          </label>
        </div>

        <ul role="list" className="flex flex-col gap-2">
          {rows.map((row, i) => (
            <li key={i} className="flex items-end gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-sm text-ink-2">{t.manualProduct(i + 1)}</span>
                <select value={row.sku} onChange={(e) => setRow(i, { sku: e.target.value })} className={`${FIELD} cursor-pointer`}>
                  <option value="">{t.manualChooseProduct}</option>
                  {CATALOG.map((p) => (
                    <option key={p.sku} value={p.sku}>
                      {p.nameSv} ({p.sku})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex w-24 shrink-0 flex-col gap-1">
                <span className="text-sm text-ink-2">{t.quantity}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={row.qty}
                  onChange={(e) => setRow(i, { qty: e.target.value })}
                  className={`${FIELD} tabular-nums`}
                />
              </label>
              <Button
                variant="ghost"
                aria-label={t.manualRemoveLine(i + 1)}
                disabled={rows.length === 1}
                onClick={() => setRows(rows.filter((_, j) => j !== i))}
                className="px-3"
              >
                <X className="size-4" strokeWidth={2} aria-hidden />
              </Button>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => setRows([...rows, emptyRow()])}>
            <Plus className="size-4" strokeWidth={2} aria-hidden />
            {t.manualAddLine}
          </Button>
          <div className="ml-auto flex gap-2">
            {onCancel && (
              <Button variant="ghost" onClick={onCancel}>
                {t.cancel}
              </Button>
            )}
            <Button variant="primary" type="submit" disabled={!fields || saving}>
              {t.manualCreate}
            </Button>
          </div>
        </div>
      </form>
    </Sheet>
  )
}
