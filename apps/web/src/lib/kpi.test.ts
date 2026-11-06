import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Country, KpiResponse, type Kpi } from '@agmd/shared'
import { mockKpi } from '../data/mockKpi.ts'
import { ApiRequestError } from './api.ts'
import { loadKpi } from './kpi.ts'

const REAL: Kpi = {
  country: 'SE',
  ordersByStatus: { DRAFT: 1, APPROVED: 2, REJECTED: 3, PICKING: 4, PICKED: 5, LOADED: 6 },
  errorsBlockedByCheckpoint: { CP1: 7, CP2: 8, CP3: 9 },
  overrides: 10,
}

const answering = (body: unknown) => async () => body
const failing = (status: number, code: 'NOT_FOUND' | 'INTERNAL' | 'NETWORK', message = 'nope') => async () => {
  throw new ApiRequestError(status, code, message)
}

test('asks the API for the chosen country', async () => {
  const asked: string[] = []
  await loadKpi('DK', async (path) => {
    asked.push(path)
    return { ...REAL, country: 'DK' }
  })
  assert.deepEqual(asked, ['/api/kpi?country=DK'])
})

test('a real answer is used as it is, not the sample', async () => {
  assert.deepEqual(await loadKpi('SE', answering(REAL)), { source: 'api', kpi: REAL })
})

test('404 falls back to the sample for that country and says it is a sample', async () => {
  const result = await loadKpi('NO', failing(404, 'NOT_FOUND'))
  assert.equal(result.source, 'sample')
  assert.equal(result.kpi.country, 'NO')
})

test('500 is an error, never the sample', async () => {
  await assert.rejects(loadKpi('SE', failing(500, 'INTERNAL', 'db down')), { message: 'db down', status: 500 })
})

test('a network failure is an error, never the sample', async () => {
  await assert.rejects(loadKpi('SE', failing(0, 'NETWORK')), { status: 0 })
})

test('an answer that does not match the schema is an error, never the sample', async () => {
  await assert.rejects(loadKpi('SE', answering({ overrides: 'many' })), ApiRequestError)
  await assert.rejects(loadKpi('SE', answering(null)), ApiRequestError)
  const { LOADED: _dropped, ...fiveStatuses } = REAL.ordersByStatus
  await assert.rejects(loadKpi('SE', answering({ ...REAL, ordersByStatus: fiveStatuses })), ApiRequestError)
})

test('the sample passes the schema for every country, with all six statuses and three checkpoints', () => {
  for (const country of Country.options) {
    const kpi = KpiResponse.parse(mockKpi(country))
    assert.equal(kpi.country, country)
    assert.equal(Object.keys(kpi.ordersByStatus).length, 6)
    assert.equal(Object.keys(kpi.errorsBlockedByCheckpoint).length, 3)
  }
})

test('the sample counts errors only at the checkpoints a country runs', () => {
  assert.deepEqual(mockKpi('DK').errorsBlockedByCheckpoint, { CP1: 9, CP2: 0, CP3: 0 })
  assert.deepEqual(mockKpi('NO').errorsBlockedByCheckpoint, { CP1: 0, CP2: 16, CP3: 0 })
})
