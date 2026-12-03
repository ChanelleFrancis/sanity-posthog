// The two PostHog calls this POC makes:
//   1. sendBatch()   - POST {ingest host}/batch/ with the PUBLIC project token (seed script only)
//   2. runEndpoint() - POST {app host}/api/environments/{id}/endpoints/{name}/run
//                      with a PERSONAL API key scoped to endpoint:read (sync script)
// We deliberately do NOT use /api/projects/{id}/query/ (ad-hoc Query API).

const MAX_RETRIES = 1

async function postJson(url, body, headers = {}, attempt = 0) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

  // Basic retry: once on 429 (honouring Retry-After) or 5xx, then give up.
  if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
    const waitSeconds = Number(res.headers.get('retry-after')) || 5
    console.warn(`PostHog returned ${res.status}; retrying in ${waitSeconds}s`)
    await new Promise((resolve) => setTimeout(resolve, waitSeconds * 1000))
    return postJson(url, body, headers, attempt + 1)
  }

  if (!res.ok) {
    const text = (await res.text()).slice(0, 300)
    const hint = {
      401: 'Check POSTHOG_PERSONAL_API_KEY.',
      403: 'The key needs the endpoint:read scope for this project.',
      404: 'Check POSTHOG_PROJECT_ID and POSTHOG_ENDPOINT_NAME (does the Endpoint exist?).',
    }[res.status] ?? ''
    throw new Error(`PostHog ${res.status} from ${url}. ${hint}\n${text}`)
  }
  return res.json()
}

// Send synthetic events. historical_migration lets PostHog accept past timestamps.
export async function sendBatch({ ingestHost, projectToken, events }) {
  return postJson(`${ingestHost}/batch/`, {
    api_key: projectToken,
    historical_migration: true,
    batch: events,
  })
}

// Run the pre-computed Endpoint. Returns its rows as plain objects, plus PostHog's
// last_refresh: when it last computed this result (null if not provided).
export async function runEndpoint({ host, projectId, endpointName, personalApiKey }) {
  const url = `${host}/api/environments/${projectId}/endpoints/${endpointName}/run`
  const json = await postJson(url, {}, { Authorization: `Bearer ${personalApiKey}` })
  return { rows: normalizeRows(json), lastRefresh: json.last_refresh ?? null }
}

// Verified against a real run: { columns: [...], results: [[...]], last_refresh, hasMore, ... }.
// Object rows are also accepted. Anything else fails loudly rather than writing bad data.
export function normalizeRows(json) {
  const results = json?.results
  if (!Array.isArray(results)) {
    throw new Error(`Unexpected Endpoint response; top-level keys: ${Object.keys(json ?? {}).join(', ')}`)
  }
  if (results.length === 0 || !Array.isArray(results[0])) return results
  if (!Array.isArray(json.columns)) {
    throw new Error('Endpoint returned array rows without a "columns" list')
  }
  return results.map((row) => Object.fromEntries(json.columns.map((col, i) => [col, row[i]])))
}
