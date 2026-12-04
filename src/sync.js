// The integration: PostHog Endpoint -> one contentMetrics doc per article in Sanity.
// Run here by scripts/sync.js. Written with no dependencies (the caller passes in a Sanity client)
// so the same function could run unchanged inside a scheduled Sanity Function in production.
import { runEndpoint } from './posthog.js'
import { buildMetricsDocs, daysBehind, hasChanged, periodEndFromRows } from './metrics.js'

const MAX_DAYS_BEHIND = 2 // daily refresh => normally 1-2 days; more means PostHog's refresh is stuck
const BATCH_SIZE = 100 // docs per transaction, well under the 4 MB mutation limit

export async function runSync({ posthog, client, dryRun = false, log = console }) {
  // 1. One call to PostHog: pre-computed pageviews per Sanity document.
  const { rows, lastRefresh } = await runEndpoint(posthog)

  // Zero rows almost always means tracking broke, not that nobody visited anything.
  // Stop rather than overwrite every article with 0.
  if (rows.length === 0) {
    throw new Error('Endpoint returned no rows. Is the site sending sanity_document_id? Nothing written.')
  }

  // Label data with the period PostHog computed, and warn (but still write) if it's stale.
  const periodEnd = periodEndFromRows(rows)
  const behind = daysBehind(periodEnd)
  if (behind > MAX_DAYS_BEHIND) {
    log.warn(`Warning: PostHog data only covers up to ${periodEnd} (${behind} days ago). Is the Endpoint's materialization refreshing?`)
  }

  // 2. Read the published articles and their current metrics docs from Sanity.
  const [articles, existing] = await Promise.all([
    client.fetch(`*[_type == "article" && !(_id in path("drafts.**"))]{ _id }`),
    client.fetch(`*[_type == "contentMetrics"]{ _id, pageviews, pageviewsPrevPeriod, changePct, periodEnd, dataAsOf }`),
  ])

  // 3. Build docs and keep only those whose numbers actually changed.
  const { docs, unmatched } = buildMetricsDocs({
    articles,
    rows,
    periodEnd,
    dataAsOf: lastRefresh,
    syncedAt: new Date().toISOString(),
  })
  const existingById = new Map(existing.map((doc) => [doc._id, doc]))
  const changed = docs.filter((doc) => hasChanged(doc, existingById.get(doc._id)))

  log.log(`Data covers the 7 days up to ${periodEnd} (PostHog computed it ${lastRefresh ?? 'at an unknown time'})`)
  log.log(`PostHog rows: ${rows.length} | articles: ${articles.length} | changed: ${changed.length} | unchanged: ${docs.length - changed.length}`)
  if (unmatched.length) log.warn(`Ignored ${unmatched.length} ids not found as articles: ${unmatched.join(', ')}`)

  // 4. Write in batches; each batch is one transaction.
  if (!dryRun) {
    for (let i = 0; i < changed.length; i += BATCH_SIZE) {
      const tx = client.transaction()
      changed.slice(i, i + BATCH_SIZE).forEach((doc) => tx.createOrReplace(doc))
      await tx.commit()
    }
  }
  return { periodEnd, changed, written: dryRun ? 0 : changed.length }
}
