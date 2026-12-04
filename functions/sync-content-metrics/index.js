// Scheduled Sanity Function: runs the sync once a day (schedule set in sanity.blueprint.js).
//
// Where its settings come from:
// - Sanity write access: a robot token defined in the blueprint, passed in as context.clientOptions.token.
//   Scheduled functions belong to the organization, so the project and dataset are set explicitly.
// - POSTHOG_PERSONAL_API_KEY: a secret, added after deploy with `sanity functions env add`.
// - Everything else: non-secret env values in sanity.blueprint.js.
import { createClient } from '@sanity/client'
import { runSync } from './sync.js'

export async function handler({ context }) {
  const env = process.env
  const missing = ['SANITY_PROJECT_ID', 'SANITY_DATASET', 'POSTHOG_HOST', 'POSTHOG_PROJECT_ID',
    'POSTHOG_ENDPOINT_NAME', 'POSTHOG_PERSONAL_API_KEY'].filter((name) => !env[name])
  if (missing.length) throw new Error(`Missing function env vars: ${missing.join(', ')}`)

  const client = createClient({
    projectId: env.SANITY_PROJECT_ID,
    dataset: env.SANITY_DATASET,
    apiVersion: '2025-02-19',
    token: context?.clientOptions?.token,
    useCdn: false,
  })

  const result = await runSync({
    client,
    posthog: {
      host: env.POSTHOG_HOST,
      projectId: env.POSTHOG_PROJECT_ID,
      endpointName: env.POSTHOG_ENDPOINT_NAME,
      personalApiKey: env.POSTHOG_PERSONAL_API_KEY,
    },
  })
  console.log(`Wrote ${result.written} contentMetrics docs.`)
}
