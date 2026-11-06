import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createScanGate } from './scanGate.ts'

const CEMENT = '7310000000010'
const FOAM = '7310000000836'

/** Feeds reads as [code, ms] pairs and returns the moments the gate let through. */
function run(reads: [string, number][]) {
  const gate = createScanGate(1500)
  return reads.filter(([code, at]) => gate(code, at)).map(([, at]) => at)
}

test('a single read is treated as a possible misread and never sent', () => {
  assert.deepEqual(run([[CEMENT, 0]]), [])
})

test('the second read in a row sends the code', () => {
  assert.deepEqual(run([[CEMENT, 0], [CEMENT, 150]]), [150])
})

test('a barcode held in frame counts once, however long it stays', () => {
  const held: [string, number][] = Array.from({ length: 100 }, (_, i) => [CEMENT, i * 200])
  assert.deepEqual(run(held), [200])
})

test('the next bag with the same EAN counts after the code left the frame for the window', () => {
  const tooSoon: [string, number][] = [[CEMENT, 0], [CEMENT, 150], [CEMENT, 1649], [CEMENT, 1800]]
  assert.deepEqual(run(tooSoon), [150])
  const afterGap: [string, number][] = [[CEMENT, 0], [CEMENT, 150], [CEMENT, 1650], [CEMENT, 1800]]
  assert.deepEqual(run(afterGap), [150, 1800])
})

test('a stray read after the window does not count until it is confirmed', () => {
  assert.deepEqual(run([[CEMENT, 0], [CEMENT, 150], [CEMENT, 5000]]), [150])
})

test('two sends of one code are always further apart than the API duplicate window', () => {
  const reads: [string, number][] = [[CEMENT, 0], [CEMENT, 100], [CEMENT, 1601], [CEMENT, 1602]]
  const [first, second] = run(reads)
  assert.ok(second! - first! >= 1500)
})

test('different codes are gated separately', () => {
  assert.deepEqual(run([[CEMENT, 0], [FOAM, 50], [CEMENT, 100], [FOAM, 150]]), [100, 150])
})
