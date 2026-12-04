import { useEffect, useState } from 'react'
import { useClient } from 'sanity'
import { Badge, Box, Card, Flex, Grid, Heading, Spinner, Stack, Text } from '@sanity/ui'

// "Performance" tab on an article: reads the article's contentMetrics doc,
// which the sync wrote. No PostHog call and no key in the browser.
export function PerformanceView({ documentId }) {
  const client = useClient({ apiVersion: '2025-02-19' })
  const [state, setState] = useState({ loading: true, metrics: null, status: null, error: null })

  useEffect(() => {
    const id = `contentMetrics.${documentId.replace(/^drafts\./, '')}`
    client
      // The article's metrics, plus the result of the most recent sync run.
      .fetch('{ "metrics": *[_id == $id][0], "status": *[_id == "posthogPerformance.status"][0] }', { id })
      .then(({ metrics, status }) => setState({ loading: false, metrics, status, error: null }))
      .catch((error) => setState({ loading: false, metrics: null, status: null, error }))
  }, [client, documentId])

  const date = (value) =>
    value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'

  if (state.loading) return <Flex padding={5} justify="center"><Spinner /></Flex>
  if (state.error) return <Message tone="critical" text={`Couldn't load metrics: ${state.error.message}`} />

  // Shown when the latest sync failed, so editors know the numbers may be out of date.
  const syncWarning = state.status && state.status.ok === false && (
    <Card padding={4} radius={2} tone="caution" border>
      <Stack gap={3}>
        <Text size={1} weight="semibold">The last sync from PostHog failed ({date(state.status.at)})</Text>
        <Text size={1}>{state.status.message}</Text>
        {state.metrics && <Text size={1} muted>The numbers below are from the last successful sync.</Text>}
      </Stack>
    </Card>
  )

  if (!state.metrics) {
    return (
      <Box padding={[4, 5]} style={{ maxWidth: 760 }}>
        <Stack gap={4}>
          {syncWarning}
          <Card padding={4} radius={2} border>
            <Text size={1}>No metrics yet. They appear after the next sync from PostHog.</Text>
          </Card>
        </Stack>
      </Box>
    )
  }

  const { pageviews, pageviewsPrevPeriod, changePct, periodEnd, dataAsOf, syncedAt } = state.metrics
  const tone = changePct == null ? 'default' : changePct < 0 ? 'critical' : 'positive'
  const change = changePct == null ? 'No baseline' : `${changePct > 0 ? '+' : ''}${changePct}%`

  return (
    <Box padding={[4, 5]} style={{ maxWidth: 760 }}>
      <Stack gap={5}>
        {syncWarning}
        <Stack gap={3}>
          <Heading size={2}>Performance</Heading>
          <Text size={1} muted>Pageviews from PostHog for the 7 days ending {periodEnd}</Text>
        </Stack>

        <Grid gridTemplateColumns={[1, 1, 3]} gap={4}>
          <Stat label="Last 7 days" value={(pageviews ?? 0).toLocaleString()} />
          <Stat label="Previous 7 days" value={(pageviewsPrevPeriod ?? 0).toLocaleString()} />
          <Stat label="Change" value={<Badge tone={tone} fontSize={2} padding={3} radius={2}>{change}</Badge>} />
        </Grid>

        <Card padding={4} radius={2} tone="transparent" border>
          <Stack gap={4}>
            <Detail label="Source" value="PostHog" />
            <Detail label="Week ending" value={periodEnd} />
            <Detail label="Data as of" value={date(dataAsOf)} />
            <Detail label="Last synced" value={date(syncedAt)} />
          </Stack>
        </Card>
      </Stack>
    </Box>
  )
}

function Stat({ label, value }) {
  return (
    <Card padding={4} radius={3} border>
      <Stack gap={4}>
        <Text size={1} weight="medium" muted>{label}</Text>
        {typeof value === 'string' ? <Heading size={4}>{value}</Heading> : <Flex>{value}</Flex>}
      </Stack>
    </Card>
  )
}

function Detail({ label, value }) {
  return (
    <Flex gap={4} justify="space-between">
      <Text size={1} muted>{label}</Text>
      <Text size={1}>{value}</Text>
    </Flex>
  )
}

function Message({ text, tone = 'transparent' }) {
  return (
    <Card padding={4} margin={4} radius={2} tone={tone} border>
      <Text size={1}>{text}</Text>
    </Card>
  )
}
