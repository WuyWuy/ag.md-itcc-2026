import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AuditEvent } from '@agmd/shared'
import { buildTimeline, collapseScans, complaintsOf, countBlocked, describeEvent, failedErpExport, overridesOf, shownCheckpoints } from './timeline.ts'

let nextId = 0
const event = (over: Partial<AuditEvent> & Pick<AuditEvent, 'type'>): AuditEvent => ({
  id: `ev${(nextId += 1)}`,
  orderId: 'ord_1',
  checkpoint: 'CP2',
  actor: 'Johan',
  actorRole: 'PICKER',
  payload: null,
  createdAt: '2026-11-05T09:42:00.000Z',
  ...over,
})

const scan = (result: unknown, over: Partial<AuditEvent> = {}) =>
  event({ type: 'ITEM_SCANNED', payload: { code: '7310000000010', result, lineNo: 1, picked: 1, ordered: 20, product: 'Cement' }, ...over })

// ---------- describeEvent: full payloads, as the API writes them ----------

test('OVERRIDE keeps the reason and the short lines', () => {
  const missing = [{ lineId: 'l2', lineNo: 2, picked: 18, ordered: 20 }]
  assert.deepEqual(describeEvent({ type: 'OVERRIDE', payload: { reason: '2 bags out of stock', missing } }), {
    type: 'OVERRIDE',
    reason: '2 bags out of stock',
    missing,
  })
})

test('CLOSE_BLOCKED keeps the short lines', () => {
  assert.deepEqual(describeEvent({ type: 'CLOSE_BLOCKED', payload: { missing: [{ lineId: 'l2', lineNo: 2, picked: 0, ordered: 5 }] } }), {
    type: 'CLOSE_BLOCKED',
    missing: [{ lineId: 'l2', lineNo: 2, picked: 0, ordered: 5 }],
  })
})

test('PICKING_CLOSED reads the overridden flag and the whole-order progress', () => {
  assert.deepEqual(describeEvent({ type: 'PICKING_CLOSED', payload: { overridden: true, picked: 18, ordered: 20 } }), {
    type: 'PICKING_CLOSED',
    overridden: true,
    picked: 18,
    ordered: 20,
  })
})

test('ORDER_REJECTED keeps the reason', () => {
  assert.deepEqual(describeEvent({ type: 'ORDER_REJECTED', payload: { reason: 'Same order sent twice' } }), {
    type: 'ORDER_REJECTED',
    reason: 'Same order sent twice',
  })
})

test('ORDER_APPROVED tells a person from an automatic approval', () => {
  assert.deepEqual(describeEvent({ type: 'ORDER_APPROVED', payload: { connector: 'ERP_SE_FILE', needsReviewLines: 1 } }), {
    type: 'ORDER_APPROVED',
    auto: false,
    reason: null,
    needsReviewLines: 1,
  })
  assert.deepEqual(describeEvent({ type: 'ORDER_APPROVED', payload: { auto: true, reason: 'CP1 disabled for NO', connector: 'NONE' } }), {
    type: 'ORDER_APPROVED',
    auto: true,
    reason: 'CP1 disabled for NO',
    needsReviewLines: null,
  })
})

test('ERP events stay labelled as simulated', () => {
  assert.deepEqual(
    describeEvent({
      type: 'ERP_EXPORTED',
      payload: { connector: 'ERP_SE_FILE', simulated: true, reference: 'SE-1', url: '/files/exports/se/1.csv', lineCount: 3 },
    }),
    { type: 'ERP_EXPORTED', connector: 'ERP_SE_FILE', simulated: true, reference: 'SE-1', lineCount: 3, retry: false },
  )
  assert.deepEqual(describeEvent({ type: 'ERP_EXPORT_FAILED', payload: { connector: 'ERP_DK_API', simulated: true, error: 'HTTP 503' } }), {
    type: 'ERP_EXPORT_FAILED',
    connector: 'ERP_DK_API',
    simulated: true,
    error: 'HTTP 503',
    retry: false,
  })
})

test('a resent ERP export is marked as a retry', () => {
  const sent = describeEvent({ type: 'ERP_EXPORTED', payload: { connector: 'ERP_DK_API', simulated: true, reference: 'DK-ERP-000002', retry: true } })
  assert.equal(sent.type === 'ERP_EXPORTED' && sent.retry, true)
})

test('failedErpExport: only while the last ERP export failed', () => {
  const failed = event({ type: 'ERP_EXPORT_FAILED', checkpoint: 'CP1', payload: { connector: 'ERP_DK_API', error: 'ERP Denmark answered 503' } })
  const sent = event({ type: 'ERP_EXPORTED', checkpoint: 'CP1', payload: { connector: 'ERP_DK_API', reference: 'DK-ERP-000002' } })
  const other = event({ type: 'PICKING_STARTED' })
  assert.equal(failedErpExport([]), null)
  assert.equal(failedErpExport([sent]), null)
  assert.deepEqual(failedErpExport([failed, other]), { connector: 'ERP_DK_API', error: 'ERP Denmark answered 503' })
  assert.equal(failedErpExport([failed, sent, other]), null)
  assert.deepEqual(failedErpExport([sent, failed]), { connector: 'ERP_DK_API', error: 'ERP Denmark answered 503' })
})

test('PHOTO_ATTACHED keeps the file path and what was blurred', () => {
  assert.deepEqual(
    describeEvent({
      type: 'PHOTO_ATTACHED',
      payload: { photoId: 'p1', url: '/files/loading/p1.jpg', blurred: true, facesDetected: 2, depot: 'Stockholm Nord' },
    }),
    { type: 'PHOTO_ATTACHED', url: '/files/loading/p1.jpg', blurred: true, facesDetected: 2 },
  )
})

test('AI_EXTRACTED reads the run details', () => {
  assert.deepEqual(
    describeEvent({
      type: 'AI_EXTRACTED',
      payload: { promptVersion: 'cp1-read@v3.1', model: 'gemini', latencyMs: 2400, replayed: true, lines: 4, needsReview: 2, orderFlags: [] },
    }),
    { type: 'AI_EXTRACTED', model: 'gemini', promptVersion: 'cp1-read@v3.1', latencyMs: 2400, replayed: true, lines: 4, needsReview: 2 },
  )
})

test('LINE_EDITED reports only what changed', () => {
  assert.deepEqual(
    describeEvent({
      type: 'LINE_EDITED',
      payload: {
        lineNo: 2,
        before: { sku: 'CEM-25', qty: 20, unit: 'st', flags: ['QTY_OUT_OF_RANGE'] },
        after: { sku: 'CEM-25', qty: 25, unit: 'st', flags: [] },
      },
    }),
    { type: 'LINE_EDITED', lineNo: 2, qty: { from: 20, to: 25 }, sku: null },
  )
})

test('ORDER_EDITED names the fields that changed', () => {
  const before = { customerRef: 'Erik', deliveryDate: null, deliveryTimeFrom: null, deliveryTimeTo: '09:00', deliveryAddress: 'Gatan 1', flags: [] }
  const after = { ...before, deliveryDate: '2026-11-12', deliveryTimeTo: '10:00' }
  assert.deepEqual(describeEvent({ type: 'ORDER_EDITED', payload: { before, after } }), { type: 'ORDER_EDITED', changed: ['date', 'time'] })
})

// ---------- describeEvent: missing payloads ----------

test('a null, empty or non-object payload never throws, for any event type', () => {
  const types: AuditEvent['type'][] = [
    'ORDER_CREATED',
    'AI_EXTRACTED',
    'LINE_EDITED',
    'ORDER_APPROVED',
    'ORDER_REJECTED',
    'ERP_EXPORTED',
    'ERP_EXPORT_FAILED',
    'PICKING_STARTED',
    'ITEM_SCANNED',
    'CLOSE_BLOCKED',
    'OVERRIDE',
    'PICKING_CLOSED',
    'LOAD_BLOCKED',
    'PHOTO_ATTACHED',
    'COUNTRY_CONFIG_CHANGED',
    'ORDER_EDITED',
  ]
  for (const type of types) {
    for (const payload of [null, undefined, {}, 'text', 42, [], true]) {
      assert.equal(describeEvent({ type, payload }).type, type)
    }
  }
})

test('OVERRIDE without a payload has no reason and no lines', () => {
  assert.deepEqual(describeEvent({ type: 'OVERRIDE', payload: null }), { type: 'OVERRIDE', reason: null, missing: [] })
})

test('PICKING_CLOSED without a flag does not claim either outcome', () => {
  assert.equal(describeEvent({ type: 'PICKING_CLOSED', payload: {} }).type, 'PICKING_CLOSED')
  assert.deepEqual(describeEvent({ type: 'PICKING_CLOSED', payload: {} }), { type: 'PICKING_CLOSED', overridden: null, picked: null, ordered: null })
})

test('an ERP event that does not mention simulated still gets the label', () => {
  assert.deepEqual(describeEvent({ type: 'ERP_EXPORTED', payload: {} }), {
    type: 'ERP_EXPORTED',
    connector: null,
    simulated: true,
    reference: null,
    lineCount: null,
    retry: false,
  })
})

test('ORDER_EDITED with no before and after names nothing', () => {
  assert.deepEqual(describeEvent({ type: 'ORDER_EDITED', payload: {} }), { type: 'ORDER_EDITED', changed: [] })
})

// ---------- describeEvent: wrong types ----------

test('fields of the wrong type read as null', () => {
  assert.deepEqual(describeEvent({ type: 'OVERRIDE', payload: { reason: 42, missing: 'none' } }), { type: 'OVERRIDE', reason: null, missing: [] })
  assert.deepEqual(describeEvent({ type: 'PICKING_CLOSED', payload: { overridden: 'yes', picked: '18', ordered: null } }), {
    type: 'PICKING_CLOSED',
    overridden: null,
    picked: null,
    ordered: null,
  })
  assert.deepEqual(describeEvent({ type: 'ORDER_REJECTED', payload: { reason: '   ' } }), { type: 'ORDER_REJECTED', reason: null })
})

test('broken entries in a missing list are dropped and partial ones kept', () => {
  assert.deepEqual(
    describeEvent({
      type: 'CLOSE_BLOCKED',
      payload: { missing: [null, 7, {}, { lineNo: 'two' }, { lineNo: 3 }, { lineId: 'l4', picked: 'x', ordered: 2 }] },
    }),
    {
      type: 'CLOSE_BLOCKED',
      missing: [
        { lineId: null, lineNo: 3, picked: null, ordered: null },
        { lineId: 'l4', lineNo: null, picked: null, ordered: 2 },
      ],
    },
  )
})

test('only a path on this server is used as a photo address', () => {
  const urlOf = (url: unknown) => {
    const d = describeEvent({ type: 'PHOTO_ATTACHED', payload: { url } })
    return d.type === 'PHOTO_ATTACHED' ? d.url : 'wrong type'
  }
  assert.equal(urlOf('/files/loading/p1.jpg'), '/files/loading/p1.jpg')
  assert.equal(urlOf('javascript:alert(1)'), null)
  assert.equal(urlOf('https://example.com/p.jpg'), null)
  assert.equal(urlOf('//example.com/p.jpg'), null)
  assert.equal(urlOf(12), null)
})

test('an unknown scan result or connector reads as null', () => {
  const s = describeEvent({ type: 'ITEM_SCANNED', payload: { result: 'MAYBE' } })
  assert.equal(s.type === 'ITEM_SCANNED' && s.result, null)
  const c = describeEvent({ type: 'ERP_EXPORTED', payload: { connector: 'FAX' } })
  assert.equal(c.type === 'ERP_EXPORTED' && c.connector, null)
})

// ---------- Collapsing scans ----------

test('good scans by one person become one count row', () => {
  const rows = collapseScans([
    scan('OK', { createdAt: '2026-11-05T09:30:00.000Z' }),
    scan('OK', { createdAt: '2026-11-05T09:31:00.000Z' }),
    scan('OK', { createdAt: '2026-11-05T09:32:00.000Z' }),
  ])
  assert.equal(rows.length, 1)
  const row = rows[0]!
  assert.equal(row.kind === 'scans' && row.count, 3)
  assert.equal(row.at, '2026-11-05T09:30:00.000Z')
  assert.equal(row.kind === 'scans' && row.until, '2026-11-05T09:32:00.000Z')
})

test('blocked scans stay separate, in time order, and the good ones around them count as one', () => {
  const rows = collapseScans([
    scan('WRONG_ITEM'),
    scan('OK'),
    scan('DUPLICATE'),
    scan('OK'),
    scan('OVER'),
    scan('OK'),
    event({ type: 'CLOSE_BLOCKED', payload: { missing: [] } }),
  ])
  const shape = rows.map((r) => (r.kind === 'scans' ? `count ${r.count}` : r.detail.type === 'ITEM_SCANNED' ? r.detail.result : r.detail.type))
  assert.deepEqual(shape, ['WRONG_ITEM', 'count 3', 'DUPLICATE', 'OVER', 'CLOSE_BLOCKED'])
})

test('two people get a count row each, so nobody is credited with the scans of another', () => {
  const rows = collapseScans([scan('OK'), scan('OK', { actor: 'Lars', actorRole: 'LOADER' }), scan('OK')])
  assert.deepEqual(
    rows.map((r) => (r.kind === 'scans' ? [r.actor, r.count] : null)),
    [
      ['Johan', 2],
      ['Lars', 1],
    ],
  )
})

test('a scan with an unreadable result is never hidden in the count', () => {
  const rows = collapseScans([scan('OK'), scan('MAYBE'), event({ type: 'ITEM_SCANNED', payload: null })])
  assert.deepEqual(
    rows.map((r) => r.kind),
    ['scans', 'event', 'event'],
  )
})

const lineEdit = (lineNo: number, before: object, after: object) =>
  event({ type: 'LINE_EDITED', checkpoint: 'CP1', payload: { lineNo, before, after } })
const QTY = (qty: number) => ({ sku: 'CEM-25', qty, unit: 'säck', flags: [] })

test('countBlocked counts refused scans, not good or unreadable ones', () => {
  assert.equal(countBlocked([scan('WRONG_ITEM'), scan('DUPLICATE'), scan('OVER'), scan('OK'), scan('MAYBE'), event({ type: 'OVERRIDE' })]), 3)
})

test('countBlocked counts a blocked close or load once per order, however often it was retried (D-019)', () => {
  assert.equal(countBlocked([event({ type: 'CLOSE_BLOCKED' }), event({ type: 'CLOSE_BLOCKED' })]), 1)
  assert.equal(countBlocked([event({ type: 'LOAD_BLOCKED' }), event({ type: 'LOAD_BLOCKED' })]), 1)
})

test('countBlocked counts a line a person really changed once, and a rejection (D-019)', () => {
  assert.equal(countBlocked([lineEdit(1, QTY(4), QTY(5)), lineEdit(1, QTY(5), QTY(6)), lineEdit(2, QTY(2), QTY(3))]), 2)
  assert.equal(countBlocked([event({ type: 'ORDER_REJECTED' })]), 1)
})

test('countBlocked ignores a line only confirmed or changed back, and a broken payload', () => {
  assert.equal(countBlocked([lineEdit(1, QTY(4), QTY(4))]), 0)
  assert.equal(countBlocked([lineEdit(1, QTY(4), QTY(5)), lineEdit(1, QTY(5), QTY(4))]), 0)
  assert.equal(countBlocked([event({ type: 'LINE_EDITED', payload: null }), event({ type: 'LINE_EDITED', payload: 'x' })]), 0)
})

// ---------- Grouping by checkpoint ----------

const checkpoints = (groups: ReturnType<typeof buildTimeline>) => groups.map((g) => g.checkpoint)

test('LOAD_BLOCKED reads the status the order was in', () => {
  assert.deepEqual(describeEvent({ type: 'LOAD_BLOCKED', payload: { status: 'APPROVED' } }), { type: 'LOAD_BLOCKED', status: 'APPROVED' })
  assert.deepEqual(describeEvent({ type: 'LOAD_BLOCKED', payload: { status: 7 } }), { type: 'LOAD_BLOCKED', status: null })
  assert.deepEqual(describeEvent({ type: 'LOAD_BLOCKED', payload: null }), { type: 'LOAD_BLOCKED', status: null })
})

test('Sweden shows all three checkpoints, even before anything happened at CP2 and CP3', () => {
  const groups = buildTimeline([event({ type: 'ORDER_CREATED', checkpoint: 'CP1' })], ['CP1', 'CP2', 'CP3'])
  assert.deepEqual(checkpoints(groups), ['CP1', 'CP2', 'CP3'])
  assert.equal(groups[1]!.rows.length, 0)
})

test('Denmark runs only CP1, so CP2 and CP3 do not appear', () => {
  assert.deepEqual(checkpoints(buildTimeline([event({ type: 'ORDER_CREATED', checkpoint: 'CP1' })], ['CP1'])), ['CP1'])
})

test('Norway runs only CP2, with the automatic approval in the general group', () => {
  const groups = buildTimeline([event({ type: 'ORDER_APPROVED', checkpoint: null, payload: { auto: true } }), scan('OK')], ['CP2'])
  assert.deepEqual(checkpoints(groups), ['CP2', null])
})

test('a checkpoint that is off now still shows the events it holds', () => {
  assert.deepEqual(checkpoints(buildTimeline([event({ type: 'PHOTO_ATTACHED', checkpoint: 'CP3' })], ['CP1'])), ['CP1', 'CP3'])
})

test('the general group only appears when it has events', () => {
  assert.deepEqual(checkpoints(buildTimeline([], ['CP2'])), ['CP2'])
})

test('a group counts the errors it blocked, including the ones behind no count row', () => {
  const [cp2] = buildTimeline([scan('OK'), scan('OK'), scan('WRONG_ITEM'), event({ type: 'CLOSE_BLOCKED' })], ['CP2'])
  assert.equal(cp2!.blocked, 2)
})

test('shownCheckpoints keeps a checkpoint that is off when it has data', () => {
  assert.deepEqual(shownCheckpoints(['CP1'], () => false), ['CP1'])
  assert.deepEqual(shownCheckpoints(['CP1'], (cp) => cp === 'CP3'), ['CP1', 'CP3'])
})

test('overridesOf finds the override and where it happened', () => {
  const override = event({ type: 'OVERRIDE', payload: { reason: '2 bags out of stock', missing: [] } })
  const [found] = overridesOf(buildTimeline([scan('OK'), override], ['CP2']))
  assert.equal(found!.checkpoint, 'CP2')
  assert.equal(found!.reason, '2 bags out of stock')
  assert.equal(found!.row.actor, 'Johan')
  assert.deepEqual(overridesOf(buildTimeline([scan('OK')], ['CP2'])), [])
})

// ---------- Complaints (D-030) ----------

test('COMPLAINT_RECEIVED keeps the text and how it came in; an odd payload shows less, not an error', () => {
  assert.deepEqual(describeEvent({ type: 'COMPLAINT_RECEIVED', payload: { via: 'PHONE', text: '2 bags missing' } }), {
    type: 'COMPLAINT_RECEIVED',
    via: 'PHONE',
    text: '2 bags missing',
  })
  assert.deepEqual(describeEvent({ type: 'COMPLAINT_RECEIVED', payload: { via: 'FAX', text: '' } }), { type: 'COMPLAINT_RECEIVED', via: null, text: null })
})

test('complaints come newest first and land in the general group of the record', () => {
  const first = event({ type: 'COMPLAINT_RECEIVED', checkpoint: null, actor: 'Maria', actorRole: 'SUPERVISOR', payload: { via: 'PHONE', text: 'First call' }, createdAt: '2026-11-06T08:00:00.000Z' })
  const second = event({ type: 'COMPLAINT_RECEIVED', checkpoint: null, actor: 'Anna', actorRole: 'ORDER_DESK', payload: { via: 'EMAIL', text: 'Second mail' }, createdAt: '2026-11-06T09:00:00.000Z' })
  const events = [event({ type: 'ORDER_CREATED', checkpoint: 'CP1' }), first, second]
  assert.deepEqual(
    complaintsOf(events).map((c) => [c.text, c.via, c.actor]),
    [
      ['Second mail', 'EMAIL', 'Anna'],
      ['First call', 'PHONE', 'Maria'],
    ],
  )
  const groups = buildTimeline(events, ['CP1'])
  assert.deepEqual(groups.map((g) => g.checkpoint), ['CP1', null])
  assert.equal(groups[1]!.rows.length, 2)
})
