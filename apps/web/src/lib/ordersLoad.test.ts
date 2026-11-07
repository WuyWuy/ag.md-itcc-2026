import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiRequestError } from './api.ts'
import { atLeast, createLoadTickets, loadFailureOf, loadOrders, loadView, type LoadProgress } from './ordersLoad.ts'

const firstLoad: LoadProgress = { loaded: false, loadFailure: null }
const worked: LoadProgress = { loaded: true, loadFailure: null }
const neverWorked: LoadProgress = { loaded: false, loadFailure: 'unreachable' }
const stoppedWorking: LoadProgress = { loaded: true, loadFailure: 'server' }

const ORDER = { id: 'ord_1', lines: [] }

/** Answers like the API: the list at /api/orders, one order per id. */
const api = (answers: Record<string, unknown>) => async (path: string) => {
  if (!(path in answers)) throw new ApiRequestError(404, 'NOT_FOUND', 'Order not found')
  return answers[path]
}

// ---------- What a screen may claim ----------

test('nothing to show during the first load is loading, not empty', () => {
  assert.equal(loadView(false, firstLoad), 'loading')
})

test('nothing to show after a load that worked is a real empty answer', () => {
  assert.equal(loadView(false, worked), 'none')
})

test('nothing to show after a failed load is an error, not empty and not "order not found"', () => {
  assert.equal(loadView(false, neverWorked), 'failed')
  // Loaded earlier, but this list or this order was not in that answer. The failed load cannot say it is gone.
  assert.equal(loadView(false, stoppedWorking), 'failed')
})

test('data from an earlier load stays on screen when a reload fails', () => {
  assert.equal(loadView(true, stoppedWorking), 'stale')
})

test('data on screen is plain data when nothing failed', () => {
  assert.equal(loadView(true, worked), 'data')
  assert.equal(loadView(true, firstLoad), 'data')
})

test('an order created while the list cannot load is shown, marked as stale', () => {
  assert.equal(loadView(true, neverWorked), 'stale')
})

// ---------- Naming the failure ----------

test('no connection or a timeout means the server cannot be reached', () => {
  assert.equal(loadFailureOf(new ApiRequestError(0, 'NETWORK', 'Cannot reach the API.')), 'unreachable')
})

test('a 5xx with no API error body came from in front of the API, such as the proxy with the API off', () => {
  assert.equal(loadFailureOf(new ApiRequestError(502, 'INTERNAL', 'HTTP 502')), 'unreachable')
  assert.equal(loadFailureOf(new ApiRequestError(530, 'INTERNAL', 'HTTP 530')), 'unreachable')
})

test('an error the API wrote itself is a server problem', () => {
  assert.equal(loadFailureOf(new ApiRequestError(500, 'INTERNAL', 'Something went wrong on the server')), 'server')
  assert.equal(loadFailureOf(new ApiRequestError(503, 'INTERNAL', 'Database is starting')), 'server')
  assert.equal(loadFailureOf(new ApiRequestError(404, 'NOT_FOUND', 'Order not found')), 'server')
})

test('an answer of the wrong shape is unreadable', () => {
  assert.equal(loadFailureOf(new TypeError('list.map is not a function')), 'unreadable')
  assert.equal(loadFailureOf(new ApiRequestError(200, 'INTERNAL', 'Wrong shape')), 'unreadable')
})

// ---------- One load ----------

test('a load that works replaces the orders and clears the failure', async () => {
  const result = await loadOrders(api({ '/api/orders': [{ id: 'ord_1' }], '/api/orders/ord_1': ORDER }))
  assert.deepEqual(result, { orders: [ORDER], loaded: true, loadFailure: null })
})

test('an empty list is a success', async () => {
  assert.deepEqual(await loadOrders(api({ '/api/orders': [] })), { orders: [], loaded: true, loadFailure: null })
})

test('a failed load touches only the failure, so the store keeps its orders and its loaded flag', async () => {
  const result = await loadOrders(async () => {
    throw new ApiRequestError(500, 'INTERNAL', 'Something went wrong on the server')
  })
  assert.deepEqual(result, { loadFailure: 'server' })
})

test('one order failing fails the whole load, so a list is never shown with orders missing', async () => {
  const result = await loadOrders(api({ '/api/orders': [{ id: 'ord_1' }, { id: 'ord_gone' }], '/api/orders/ord_1': ORDER }))
  assert.deepEqual(result, { loadFailure: 'server' })
})

test('a list that is not a list is unreadable', async () => {
  assert.deepEqual(await loadOrders(api({ '/api/orders': null })), { loadFailure: 'unreadable' })
  assert.deepEqual(await loadOrders(api({ '/api/orders': { orders: [] } })), { loadFailure: 'unreadable' })
})

test('an order that is not an order is unreadable, instead of crashing the screen that reads it', async () => {
  const result = await loadOrders(api({ '/api/orders': [{ id: 'ord_1' }], '/api/orders/ord_1': null }))
  assert.deepEqual(result, { loadFailure: 'unreadable' })
})

test('a request that never answers ends as unreachable', async () => {
  const result = await loadOrders(() => new Promise(() => {}), 5)
  assert.deepEqual(result, { loadFailure: 'unreachable' })
})

// ---------- Try again ----------

test('a quick answer still waits for the minimum time, so "Trying…" can be read', async () => {
  const start = Date.now()
  assert.equal(await atLeast(Promise.resolve('done'), 40), 'done')
  assert.ok(Date.now() - start >= 35)
})

test('a slow answer is not delayed further', async () => {
  const start = Date.now()
  await atLeast(new Promise((resolve) => setTimeout(resolve, 60)), 10)
  assert.ok(Date.now() - start < 200)
})

// ---------- Loads that overlap ----------

test('an older answer is dropped once a newer one was used', () => {
  const start = createLoadTickets()
  const older = start()
  const newer = start()
  assert.equal(newer(), true)
  assert.equal(older(), false)
})

test('an older answer is used while no newer one has come back, so polling cannot starve a slow network', () => {
  const start = createLoadTickets()
  const older = start()
  const newer = start()
  assert.equal(older(), true)
  assert.equal(newer(), true)
})
