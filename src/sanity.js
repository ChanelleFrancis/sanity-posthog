import { createClient } from '@sanity/client'
import { requireEnv } from './config.js'

export function sanityClient() {
  const env = requireEnv('SANITY_PROJECT_ID', 'SANITY_DATASET', 'SANITY_TOKEN')
  return createClient({
    projectId: env.SANITY_PROJECT_ID,
    dataset: env.SANITY_DATASET,
    token: env.SANITY_TOKEN,
    apiVersion: '2025-02-19',
    useCdn: false, // we need fresh data, and writes never go through the CDN
  })
}
