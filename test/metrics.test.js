import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildMetricsDocs, changePct, daysBehind, hasChanged, periodEndFromRows } from '../functions/sync-content-metrics/metrics.js'

test('period end comes from PostHog rows, not the sync clock', () => {
  assert.equal(periodEndFromRows([{ period_end: '2026-12-02' }, { period_end: '2026-12-02T00:00:00' }]), '2026-12-02')
  assert.throws(() => periodEndFromRows([{ period_end: '2026-12-01' }, { period_end: '2026-12-02' }]))
  assert.throws(() => periodEndFromRows([{}]))
})

test('daysBehind counts whole days to today (UTC)', () => {
  const now = new Date('2026-12-04T06:00:00Z')
  assert.equal(daysBehind('2026-12-02', now), 2)
  assert.equal(daysBehind('2026-11-29', now), 5)
})
import { normalizeRows } from '../functions/sync-content-metrics/posthog.js'

test('builds one doc per article, zero-filling articles with no events', () => {
  const { docs, unmatched } = buildMetricsDocs({
    articles: [{ _id: 'a' }, { _id: 'b' }],
    rows: [
      { document_id: 'a', pageviews: 50, pageviews_prev: 100 },
      { document_id: 'drafts.a', pageviews: 5, pageviews_prev: 0 }, // merged into published id
      { document_id: 'ghost', pageviews: 9, pageviews_prev: 9 },
    ],
    periodEnd: '2026-12-03',
    syncedAt: 'now',
  })
  assert.equal(docs.length, 2)
  assert.equal(docs[0]._id, 'contentMetrics.a')
  assert.equal(docs[0].pageviews, 55)
  assert.equal(docs[0].changePct, -45)
  assert.equal(docs[1].pageviews, 0)
  assert.equal(docs[1].changePct, null)
  assert.deepEqual(unmatched, ['ghost'])
})

test('changePct avoids dividing by zero', () => {
  assert.equal(changePct(10, 0), null)
  assert.equal(changePct(150, 300), -50)
})

test('hasChanged ignores syncedAt', () => {
  const doc = { pageviews: 1, pageviewsPrevPeriod: 2, changePct: -50, periodEnd: 'd', syncedAt: 'x' }
  assert.equal(hasChanged(doc, { ...doc, syncedAt: 'y' }), false)
  assert.equal(hasChanged(doc, { ...doc, pageviews: 3 }), true)
  assert.equal(hasChanged({ ...doc, dataAsOf: 't2' }, { ...doc, dataAsOf: 't1' }), true)
  assert.equal(hasChanged(doc, undefined), true)
})

test('normalizeRows handles object rows and column/array rows', () => {
  assert.deepEqual(normalizeRows({ results: [{ document_id: 'a' }] }), [{ document_id: 'a' }])
  assert.deepEqual(
    normalizeRows({ columns: ['document_id', 'pageviews'], results: [['a', 3]] }),
    [{ document_id: 'a', pageviews: 3 }],
  )
  assert.throws(() => normalizeRows({ data: [] }), /Unexpected Endpoint response/)
})
