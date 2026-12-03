// The integration: PostHog Endpoint -> one contentMetrics doc per article in Sanity.
// In production this body would run inside a scheduled Sanity Function (daily).
// Usage: node --env-file=.env scripts/sync.js [--dry-run]
import { requireEnv } from '../src/config.js'
import { runEndpoint } from '../src/posthog.js'
import { sanityClient } from '../src/sanity.js'
import { buildMetricsDocs, daysBehind, hasChanged, periodEndFromRows } from '../src/metrics.js'

const MAX_DAYS_BEHIND = 2 // daily refresh => normally 1-2 days; more means PostHog's refresh is stuck

const dryRun = process.argv.includes('--dry-run')
const env = requireEnv(
  'POSTHOG_HOST', 'POSTHOG_PROJECT_ID', 'POSTHOG_ENDPOINT_NAME', 'POSTHOG_PERSONAL_API_KEY',
)

// 1. One call to PostHog: pre-computed pageviews per Sanity document.
const { rows, lastRefresh } = await runEndpoint({
  host: env.POSTHOG_HOST,
  projectId: env.POSTHOG_PROJECT_ID,
  endpointName: env.POSTHOG_ENDPOINT_NAME,
  personalApiKey: env.POSTHOG_PERSONAL_API_KEY,
})

// Zero rows almost always means tracking broke, not that nobody visited anything.
// Stop rather than overwrite every article with 0.
if (rows.length === 0) {
  console.error('Endpoint returned no rows. Is the site sending sanity_document_id? Nothing written.')
  process.exit(1)
}

// Label data with the period PostHog computed, and warn (but still write) if it's stale.
const periodEnd = periodEndFromRows(rows)
const behind = daysBehind(periodEnd)
if (behind > MAX_DAYS_BEHIND) {
  console.warn(`Warning: PostHog data only covers up to ${periodEnd} (${behind} days ago). Is the Endpoint's materialization refreshing?`)
}

// 2. Read the published articles and their current metrics docs from Sanity.
const client = sanityClient()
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

console.log(`Data covers the 7 days up to ${periodEnd} (PostHog computed it ${lastRefresh ?? 'at an unknown time'})`)
console.log(`PostHog rows: ${rows.length} | articles: ${articles.length} | changed: ${changed.length} | unchanged: ${docs.length - changed.length}`)
if (unmatched.length) console.warn(`Ignored ${unmatched.length} ids not found as articles: ${unmatched.join(', ')}`)

if (dryRun) {
  console.log(JSON.stringify(changed, null, 2))
  console.log('Dry run: nothing written.')
  process.exit(0)
}

// 4. Write in batches; each batch is one transaction (well under the 4 MB mutation limit).
for (let i = 0; i < changed.length; i += 100) {
  const tx = client.transaction()
  changed.slice(i, i + 100).forEach((doc) => tx.createOrReplace(doc))
  await tx.commit()
}
console.log(`Wrote ${changed.length} contentMetrics docs to Sanity.`)
