// Run the sync. In production this would run as a scheduled Sanity Function, on a schedule each customer picks (see RD_TECHNICAL_HANDOFF.md).
// Usage: npm run sync
import { requireEnv } from '../src/config.js'
import { sanityClient } from '../src/sanity.js'
import { runSync } from '../src/sync.js'

const env = requireEnv(
  'POSTHOG_HOST', 'POSTHOG_PROJECT_ID', 'POSTHOG_ENDPOINT_NAME', 'POSTHOG_PERSONAL_API_KEY',
)

try {
  const { written } = await runSync({
    client: sanityClient(),
    posthog: {
      host: env.POSTHOG_HOST,
      projectId: env.POSTHOG_PROJECT_ID,
      endpointName: env.POSTHOG_ENDPOINT_NAME,
      personalApiKey: env.POSTHOG_PERSONAL_API_KEY,
    },
  })
  console.log(`Wrote ${written} contentMetrics docs to Sanity.`)
} catch (error) {
  console.error(`Sync failed: ${error.message}`)
  if (error.details) console.error(`Details: ${error.details}`)
  process.exit(1)
}
