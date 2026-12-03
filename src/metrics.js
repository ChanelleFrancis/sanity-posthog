// Pure functions (no network) that turn Endpoint rows into Sanity documents.

// dataAsOf is included so a new PostHog refresh is written even if the numbers match.
const METRIC_FIELDS = ['pageviews', 'pageviewsPrevPeriod', 'changePct', 'periodEnd', 'dataAsOf']

// The metrics doc for an article always has the same _id, so every sync
// replaces it instead of creating a new one. The dot also makes it a "path" id.
export function metricsDocId(articleId) {
  return `contentMetrics.${articleId}`
}

// Events might carry a draft id if the site previews drafts; metrics belong to the published doc.
export function publishedId(id) {
  return String(id).replace(/^drafts\./, '')
}

export function changePct(current, previous) {
  if (!previous) return null // avoid dividing by zero; "no baseline" is not a % change
  return Math.round(((current - previous) / previous) * 1000) / 10
}

// The date the data covers comes from PostHog (computed at its last refresh),
// never from the sync's own clock, so a late or early sync can't mislabel data.
export function periodEndFromRows(rows) {
  const dates = new Set(rows.map((row) => String(row.period_end ?? '').slice(0, 10)))
  if (dates.size !== 1 || dates.has('')) {
    throw new Error(`Expected one period_end across all rows, got: ${[...dates].join(', ') || 'none'}`)
  }
  return [...dates][0]
}

// Whole days between the last day PostHog counted and today (UTC).
// With a daily refresh this is normally 1 or 2; more means the refresh is behind.
export function daysBehind(periodEnd, now = new Date()) {
  const today = Date.parse(now.toISOString().slice(0, 10))
  return Math.round((today - Date.parse(periodEnd)) / 86_400_000)
}

// articles: [{ _id }] from Sanity; rows: [{ document_id, pageviews, pageviews_prev }] from PostHog.
// Every article gets a doc (zero if PostHog had no events for it).
// Rows for ids that aren't articles in Sanity are returned as `unmatched`.
export function buildMetricsDocs({ articles, rows, periodEnd, dataAsOf = null, syncedAt }) {
  const byId = new Map()
  for (const row of rows) {
    const id = publishedId(row.document_id)
    const prev = byId.get(id) ?? { pageviews: 0, pageviewsPrev: 0 }
    byId.set(id, {
      pageviews: prev.pageviews + Number(row.pageviews ?? 0),
      pageviewsPrev: prev.pageviewsPrev + Number(row.pageviews_prev ?? 0),
    })
  }

  const docs = articles.map(({ _id }) => {
    const m = byId.get(_id) ?? { pageviews: 0, pageviewsPrev: 0 }
    return {
      _id: metricsDocId(_id),
      _type: 'contentMetrics',
      // Weak reference: deleting an article is never blocked by its metrics doc.
      article: { _type: 'reference', _ref: _id, _weak: true },
      pageviews: m.pageviews,
      pageviewsPrevPeriod: m.pageviewsPrev,
      changePct: changePct(m.pageviews, m.pageviewsPrev),
      periodEnd,
      dataAsOf, // when PostHog last computed these numbers
      source: 'posthog',
      syncedAt,
    }
  })

  const articleIds = new Set(articles.map((a) => a._id))
  const unmatched = [...byId.keys()].filter((id) => !articleIds.has(id))
  return { docs, unmatched }
}

// Skip writes when nothing changed: fewer mutations, less history noise, no webhook triggers.
export function hasChanged(next, existing) {
  if (!existing) return true
  return METRIC_FIELDS.some((field) => next[field] !== existing[field])
}
