// The two PostHog calls this POC makes:
//   1. sendBatch()   - POST {ingest host}/batch/ with the PUBLIC project token (seed script only)
//   2. runEndpoint() - POST {app host}/api/environments/{id}/endpoints/{name}/run
//                      with a PERSONAL API key scoped to endpoint:read (sync script)
// We deliberately do NOT use /api/projects/{id}/query/ (ad-hoc Query API).

const MAX_RETRIES = 1
const TIMEOUT_MS = 30_000

// An error with a plain-language first line (shown to editors in the Studio)
// and the technical details kept separately (logged in the terminal).
export class PostHogError extends Error {
  constructor(message, details = '') {
    super(message)
    this.details = details
  }
}

const wait = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000))

async function postJson(url, body, headers = {}, attempt = 0) {
  let res
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch (error) {
    // Network failure or timeout: PostHog never answered.
    if (attempt < MAX_RETRIES) {
      console.warn(`Couldn't reach PostHog (${error.message}); retrying in 5s`)
      await wait(5)
      return postJson(url, body, headers, attempt + 1)
    }
    const reason = error.name === 'TimeoutError' ? `didn't answer within ${TIMEOUT_MS / 1000}s` : 'could not be reached'
    throw new PostHogError(`PostHog ${reason}. Try again later.`, `${url}: ${error.cause?.message ?? error.message}`)
  }

  // Basic retry: once on 429 (honouring Retry-After) or 5xx, then give up.
  if ((res.status === 429 || res.status >= 500) && attempt < MAX_RETRIES) {
    const waitSeconds = Number(res.headers.get('retry-after')) || 5
    console.warn(`PostHog returned ${res.status}; retrying in ${waitSeconds}s`)
    await wait(waitSeconds)
    return postJson(url, body, headers, attempt + 1)
  }

  if (!res.ok) {
    const error = new PostHogError(`PostHog returned an error (${res.status}).`, `${url}: ${(await res.text()).slice(0, 300)}`)
    error.status = res.status
    throw error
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

// Run the Endpoint. Returns its rows as plain objects, plus PostHog's
// last_refresh: when it computed this result (null if not provided).
export async function runEndpoint({ host, projectId, endpointName, personalApiKey }) {
  const url = `${host}/api/environments/${projectId}/endpoints/${endpointName}/run`
  let json
  try {
    json = await postJson(url, {}, { Authorization: `Bearer ${personalApiKey}` })
  } catch (error) {
    // Replace the generic message with what to check, for the errors we can explain.
    const message = {
      401: 'PostHog rejected the API key. Check it is still valid.',
      403: 'The PostHog API key is missing the "Endpoint: Read" permission for this project.',
      404: `PostHog Endpoint "${endpointName}" was not found. Check it exists in PostHog project ${projectId} and the name matches.`,
    }[error.status]
    if (message) error.message = message
    throw error
  }
  return { rows: normalizeRows(json), lastRefresh: json.last_refresh ?? null }
}

// Verified against a real run: { columns: [...], results: [[...]], last_refresh, hasMore, ... }.
// Object rows are also accepted. Anything else fails loudly rather than writing bad data.
export function normalizeRows(json) {
  const results = json?.results
  if (!Array.isArray(results)) {
    throw new PostHogError('PostHog sent a response the sync did not recognize.', `top-level keys: ${Object.keys(json ?? {}).join(', ')}`)
  }
  if (results.length === 0 || !Array.isArray(results[0])) return results
  if (!Array.isArray(json.columns)) {
    throw new PostHogError('PostHog sent a response the sync did not recognize.', 'array rows without a "columns" list')
  }
  return results.map((row) => Object.fromEntries(json.columns.map((col, i) => [col, row[i]])))
}
