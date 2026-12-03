import { useEffect, useState } from 'react'
import { useClient } from 'sanity'
import { Badge, Box, Card, Flex, Grid, Heading, Spinner, Stack, Text } from '@sanity/ui'

// "Performance" tab on an article: reads the article's contentMetrics doc,
// which the sync wrote. No PostHog call and no key in the browser.
export function PerformanceView({ documentId }) {
  const client = useClient({ apiVersion: '2025-02-19' })
  const [state, setState] = useState({ loading: true, metrics: null, error: null })

  useEffect(() => {
    const id = `contentMetrics.${documentId.replace(/^drafts\./, '')}`
    client
      .fetch('*[_id == $id][0]', { id })
      .then((metrics) => setState({ loading: false, metrics, error: null }))
      .catch((error) => setState({ loading: false, metrics: null, error }))
  }, [client, documentId])

  if (state.loading) return <Flex padding={5} justify="center"><Spinner /></Flex>
  if (state.error) return <Message tone="critical" text={`Couldn't load metrics: ${state.error.message}`} />
  if (!state.metrics) return <Message text="No metrics yet. They appear after the next daily sync from PostHog." />

  const { pageviews, pageviewsPrevPeriod, changePct, periodEnd, dataAsOf, syncedAt } = state.metrics
  const tone = changePct == null ? 'default' : changePct < 0 ? 'critical' : 'positive'
  const change = changePct == null ? 'No baseline' : `${changePct > 0 ? '+' : ''}${changePct}%`

  return (
    <Box padding={4}>
      <Stack space={4}>
        <Heading size={1}>Performance</Heading>
        <Grid columns={[1, 3]} gap={3}>
          <Stat label="Pageviews, last 7 days" value={pageviews} />
          <Stat label="Previous 7 days" value={pageviewsPrevPeriod} />
          <Card padding={4} radius={2} border>
            <Stack space={3}>
              <Text size={1} muted>Change</Text>
              <Flex><Badge tone={tone} fontSize={3} padding={2}>{change}</Badge></Flex>
            </Stack>
          </Card>
        </Grid>
        <Text size={1} muted>
          Source: PostHog · Week ending {periodEnd}
          {dataAsOf && ` · Data as of ${new Date(dataAsOf).toLocaleString()}`}
          {' · '}Last synced {new Date(syncedAt).toLocaleString()}
        </Text>
      </Stack>
    </Box>
  )
}

function Stat({ label, value }) {
  return (
    <Card padding={4} radius={2} border>
      <Stack space={3}>
        <Text size={1} muted>{label}</Text>
        <Heading size={3}>{(value ?? 0).toLocaleString()}</Heading>
      </Stack>
    </Card>
  )
}

function Message({ text, tone = 'transparent' }) {
  return (
    <Card padding={4} margin={4} radius={2} tone={tone} border>
      <Text size={1}>{text}</Text>
    </Card>
  )
}
