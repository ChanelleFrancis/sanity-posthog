// Sends synthetic $pageview events to PostHog, tagged with sanity_document_id.
// Default: the last 14 days. `--days N` seeds only the last N days, to top up data
// before a demo without double-counting days that were already seeded.
// This stands in for the customer's website, which in production would add
// `sanity_document_id` to the pageviews posthog-js already captures.
import { requireEnv } from '../src/config.js'
import { sendBatch } from '../functions/sync-content-metrics/posthog.js'
import { demoArticles } from '../src/demo-articles.js'

const env = requireEnv('POSTHOG_INGEST_HOST', 'POSTHOG_PROJECT_TOKEN')
const DAY_MS = 86_400_000
const daysArg = process.argv.indexOf('--days')
const DAYS = daysArg > -1 ? Number(process.argv[daysArg + 1]) : 14
if (!Number.isInteger(DAYS) || DAYS < 1 || DAYS > 14) throw new Error('--days must be a whole number from 1 to 14')
const todayUtc = new Date(new Date().toISOString().slice(0, 10)).getTime()

const events = []
for (const article of demoArticles) {
  // daysAgo 1-7 = last week, 8-14 = the week before. Today is left out on purpose.
  for (let daysAgo = 1; daysAgo <= DAYS; daysAgo++) {
    const weekTotal = daysAgo <= 7 ? article.lastWeek : article.prevWeek
    // Spread the weekly total across 7 days (remainder goes to the first days).
    const dayIndex = (daysAgo - 1) % 7
    const count = Math.floor(weekTotal / 7) + (dayIndex < weekTotal % 7 ? 1 : 0)

    for (let n = 0; n < count; n++) {
      const timestamp = new Date(todayUtc - daysAgo * DAY_MS + Math.floor(Math.random() * DAY_MS))
      events.push({
        event: '$pageview',
        distinct_id: `synthetic-visitor-${Math.floor(Math.random() * 500)}`,
        timestamp: timestamp.toISOString(),
        properties: {
          sanity_document_id: article._id,
          $current_url: `https://example.com/blog/${article.slug}`,
          synthetic: true, // easy to filter out or delete later
        },
      })
    }
  }
}

// PostHog returns 200 even for malformed events and silently drops them, so check first.
const invalid = events.filter((e) => !e.event || !e.distinct_id || !e.timestamp)
if (invalid.length) throw new Error(`${invalid.length} invalid events; not sending.`)

// Request bodies must stay under 20 MB; 1,000 events per request is far below that.
for (let i = 0; i < events.length; i += 1000) {
  await sendBatch({
    ingestHost: env.POSTHOG_INGEST_HOST,
    projectToken: env.POSTHOG_PROJECT_TOKEN,
    events: events.slice(i, i + 1000),
  })
}
console.log(`Sent ${events.length} synthetic pageviews for ${demoArticles.length} articles over the last ${DAYS} days.`)
