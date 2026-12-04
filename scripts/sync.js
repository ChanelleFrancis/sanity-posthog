// Run the sync. In production this would run as a scheduled Sanity Function, on a schedule each customer picks (see SPEC.md).
// Usage: node --env-file=.env scripts/sync.js [--dry-run]
import { requireEnv } from '../src/config.js'
import { sanityClient } from '../src/sanity.js'
import { runSync } from '../src/sync.js'

const dryRun = process.argv.includes('--dry-run')
const env = requireEnv(
  'POSTHOG_HOST', 'POSTHOG_PROJECT_ID', 'POSTHOG_ENDPOINT_NAME', 'POSTHOG_PERSONAL_API_KEY',
)

try {
  const { changed, written } = await runSync({
    client: sanityClient(),
    dryRun,
    posthog: {
      host: env.POSTHOG_HOST,
      projectId: env.POSTHOG_PROJECT_ID,
      endpointName: env.POSTHOG_ENDPOINT_NAME,
      personalApiKey: env.POSTHOG_PERSONAL_API_KEY,
    },
  })
  if (dryRun) {
    console.log(JSON.stringify(changed, null, 2))
    console.log('Dry run: nothing written.')
  } else {
    console.log(`Wrote ${written} contentMetrics docs to Sanity.`)
  }
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
