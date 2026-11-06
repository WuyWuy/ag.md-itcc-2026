import assert from 'node:assert/strict'
import { test } from 'node:test'
import { toManualFields, type ManualRow } from './manualOrder.ts'

const form = (rows: ManualRow[]) => ({ customer: '', date: '', address: '', rows })
const cement = { sku: 'CEM-25', qty: '20' }

test('a complete form becomes the request fields, trimmed', () => {
  assert.deepEqual(
    toManualFields({ customer: ' Erik ', date: '2026-11-10', address: ' Storgatan 1 ', rows: [cement] }),
    { customerRef: 'Erik', deliveryDate: '2026-11-10', deliveryAddress: 'Storgatan 1', lines: [{ sku: 'CEM-25', qty: 20 }] },
  )
})

test('empty order fields become null, so the API flags what is missing', () => {
  const fields = toManualFields(form([cement]))!
  assert.equal(fields.customerRef, null)
  assert.equal(fields.deliveryDate, null)
  assert.equal(fields.deliveryAddress, null)
})

test('a form without a complete line cannot be sent', () => {
  assert.equal(toManualFields(form([])), null)
  assert.equal(toManualFields(form([{ sku: '', qty: '' }])), null)
})

test('a half-filled line stops the form instead of being dropped', () => {
  assert.equal(toManualFields(form([cement, { sku: 'FOG-PU-750', qty: '' }])), null)
  assert.equal(toManualFields(form([cement, { sku: '', qty: '3' }])), null)
})

test('a quantity must be a whole number above zero', () => {
  for (const qty of ['0', '-2', '1.5', 'abc']) {
    assert.equal(toManualFields(form([{ sku: 'CEM-25', qty }])), null, `qty "${qty}"`)
  }
})

test('blank rows are ignored', () => {
  assert.deepEqual(toManualFields(form([{ sku: '', qty: '' }, cement]))!.lines, [{ sku: 'CEM-25', qty: 20 }])
})

test('the same product twice becomes one line', () => {
  const lines = toManualFields(form([cement, { sku: 'FOG-PU-750', qty: '2' }, { sku: 'CEM-25', qty: '5' }]))!.lines
  assert.deepEqual(lines, [{ sku: 'CEM-25', qty: 25 }, { sku: 'FOG-PU-750', qty: 2 }])
})
