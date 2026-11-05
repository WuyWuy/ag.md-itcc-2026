import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clock, deliveryDay, deliveryWindow, received, seconds } from './format.ts'

const words = { timeBefore: (t: string) => `Before ${t}`, timeAfter: (t: string) => `After ${t}` }
const NOON_UTC = '2026-11-05T12:00:00.000Z'

test('clock shows depot-local time, whatever the laptop is set to', () => {
  assert.equal(clock(NOON_UTC, 'SE', 'sv-SE'), '13:00') // Stockholm is UTC+1 in November
  assert.equal(clock('2026-07-05T12:00:00.000Z', 'NO', 'sv-SE'), '14:00') // summer time
})

test('received: today shows only the time', () => {
  assert.equal(received(NOON_UTC, 'SE', 'sv-SE', 'Igår', new Date('2026-11-05T15:00:00.000Z')), '13:00')
})

test('received: yesterday shows the word and the time', () => {
  assert.equal(received(NOON_UTC, 'SE', 'sv-SE', 'Igår', new Date('2026-11-06T15:00:00.000Z')), 'Igår 13:00')
})

test('received: anything older shows the date', () => {
  assert.equal(received(NOON_UTC, 'SE', 'en-GB', 'Yesterday', new Date('2026-11-09T15:00:00.000Z')), '5 Nov')
})

test('received: "today" is decided in the depot time zone, not in UTC', () => {
  // 23:30 UTC on the 5th is already 00:30 on the 6th in Stockholm.
  const iso = '2026-11-05T23:30:00.000Z'
  assert.equal(received(iso, 'SE', 'sv-SE', 'Igår', new Date('2026-11-06T08:00:00.000Z')), '00:30')
})

test('deliveryDay never shifts the day, because a delivery date has no time zone', () => {
  assert.match(deliveryDay('2026-11-10', 'en-GB'), /^Tue,? 10 Nov$/) // the comma differs between ICU versions
})

test('deliveryWindow: both ends, one end, or nothing', () => {
  assert.equal(deliveryWindow('07:00', '09:00', words), '07:00–09:00')
  assert.equal(deliveryWindow(null, '09:00', words), 'Before 09:00')
  assert.equal(deliveryWindow('13:00', null, words), 'After 13:00')
  assert.equal(deliveryWindow(null, null, words), null)
})

test('seconds shows one decimal in the language of the screen', () => {
  assert.equal(seconds(1840, 'en-GB'), '1.8')
  assert.equal(seconds(1840, 'sv-SE'), '1,8')
  assert.equal(seconds(2000, 'en-GB'), '2.0')
})
