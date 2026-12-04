// Sanity Blueprint: deploys the daily sync as a scheduled Sanity Function.
// Deploy steps are in the README ("Deploy the scheduled Function").
import { defineBlueprint, defineRobotToken, defineScheduledFunction } from '@sanity/blueprints'

const SANITY_PROJECT_ID = 'q6ayn9vl'

export default defineBlueprint({
  resources: [
    // Scheduled functions belong to the organization, so they get no project access by default.
    // This robot token is created and managed by Sanity at deploy time and passed to the
    // function at runtime; no Sanity token is stored anywhere else.
    defineRobotToken({
      name: 'content-metrics-sync',
      label: 'PostHog content metrics sync',
      memberships: [
        { resourceType: 'project', resourceId: SANITY_PROJECT_ID, roleNames: ['editor'] },
      ],
    }),
    defineScheduledFunction({
      name: 'sync-content-metrics',
      // 06:00 UTC daily: after PostHog's daily Endpoint refresh. Free plan allows daily at most.
      event: { expression: '0 6 * * *' },
      timeout: 60, // seconds; the default of 10 is tight for a network-bound sync
      robotToken: '$.resources.content-metrics-sync.token',
      // Non-secret settings only. POSTHOG_PERSONAL_API_KEY is added after deploy with
      // `npx sanity functions env add sync-content-metrics POSTHOG_PERSONAL_API_KEY <key>`.
      env: {
        SANITY_PROJECT_ID,
        SANITY_DATASET: 'production',
        POSTHOG_HOST: 'https://us.posthog.com',
        POSTHOG_PROJECT_ID: '777465',
        POSTHOG_ENDPOINT_NAME: 'sanity_content_metrics',
      },
    }),
  ],
})
