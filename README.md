# Sanity × PostHog: article performance in Sanity (POC)

Editors work in Sanity but can't see how their articles perform; that data lives in PostHog.
This proof of concept syncs **pageviews per article** from PostHog into Sanity once a day,
so performance sits next to the content.

```
Website ──pageviews tagged with sanity_document_id──▶ PostHog
PostHog Endpoint (pre-computed daily) ──1 API call──▶ Sanity Function (daily, 06:00 UTC)
Sanity Function ──createOrReplace contentMetrics.<articleId>──▶ Sanity ──▶ Studio Performance tab
```

| Deliverable | File |
|---|---|
| Technical spec and R&D handoff | [SPEC.md](SPEC.md) |
| Partner-facing summary | [PARTNER_SUMMARY.md](PARTNER_SUMMARY.md) |
| AI usage note | [AI_USAGE.md](AI_USAGE.md) (full log: [AI_USAGE_LOG.md](AI_USAGE_LOG.md)) |
| 5-minute demo script | [DEMO.md](DEMO.md) |
| PostHog setup guide for customers | [POSTHOG_SETUP.md](POSTHOG_SETUP.md) |

This README only covers running the prototype.

## What's in here

| Path | Purpose |
|---|---|
| `posthog/sanity_content_metrics.sql` | SQL for the PostHog Endpoint (pageviews last 7 days vs previous 7, per document) |
| `scripts/seed-sanity.js` | Creates 10 demo articles in Sanity |
| `scripts/seed-posthog.js` | Sends ~3,800 synthetic pageviews over the last 14 days to PostHog |
| `functions/sync-content-metrics/` | **The integration.** A scheduled Sanity Function: runs the Endpoint, writes one `contentMetrics` doc per article |
| `sanity.blueprint.js` | Deploys that Function to run daily at 06:00 UTC, with its own Sanity robot token |
| `scripts/sync.js` | Runs the same sync code locally (`--dry-run` to preview) |
| `scripts/seed-posthog.js --days N` | Tops up only the last N days, e.g. before a demo (re-running the full seed would double-count) |
| `scripts/report.js` | Prints what an editor would see, biggest drop first |
| `src/` | Local-only helpers: env config, Sanity client, demo article data |
| `test/` | Offline tests for the metric logic (no credentials needed) |

## Prerequisites

- Node.js 22+
- A Sanity project and dataset, with a robot token that has **Editor** (write) access
- A free PostHog Cloud project (US region in these examples), with:
  - the **project API key** (`phc_…`, public, only sends events)
  - a **personal API key** (`phx_…`) with only the **`endpoint:read`** scope

## Setup

```bash
npm install
cp .env.example .env   # then fill in the values; .env is git-ignored
npm test               # optional: checks the metric logic offline
```

## Run the demo

**1. Create demo content and traffic**

```bash
npm run seed:sanity
npm run seed:posthog
```

Give PostHog a few minutes to ingest the events.

**2. Create the PostHog Endpoint (one time, in the PostHog UI)**

1. Open the SQL editor, paste `posthog/sanity_content_metrics.sql`, and run it to check you get one row per article.
2. Save it as an **Endpoint** named `sanity_content_metrics`.
3. Turn on **materialization** with a **1 day** refresh. Without this, every call runs the query live
   under PostHog's standard API limits.

**3. Sync and view**

```bash
npm run sync:dry   # shows what would be written, writes nothing
npm run sync       # writes contentMetrics docs to Sanity
npm run report     # the editor's view
```

Run `npm run sync` again: it reports `changed: 0` because unchanged docs are skipped.

> **Behind a corporate or sandbox HTTPS proxy?** Node's built-in `fetch` (used for the PostHog calls)
> ignores `HTTPS_PROXY` unless you run with `NODE_USE_ENV_PROXY=1` (Node 22.21+), e.g.
> `NODE_USE_ENV_PROXY=1 npm run sync`. On a normal machine you don't need this.

## Deploy the scheduled Function (next step, not done yet)

The Function is built and passes Sanity's local test runner, but hasn't been deployed. Until then, run the sync with
`npm run sync`, which uses the same code.

The same sync runs inside Sanity once a day. Deploying needs a Sanity **organization admin** (or the
blueprint deployer role) and your organization ID from [sanity.io/manage](https://www.sanity.io/manage).
Run from the repo root:

```bash
npx sanity@latest blueprints init . --type js --stack-name production --organization-id <your-org-id>
npx sanity@latest blueprints deploy
npx sanity@latest functions env add sync-content-metrics POSTHOG_PERSONAL_API_KEY "<phx_ key>"
npx sanity@latest functions logs sync-content-metrics
```

- `blueprints deploy` creates a **robot token** with Editor access to the project and passes it to the
  Function at runtime. No Sanity token is stored in the repo or on anyone's machine.
- The PostHog key is stored by Sanity's Functions service, not in the blueprint or the repo. It can only be
  added after the first deploy.
- Test locally first: put the same env vars in front of `npx sanity@latest functions test sync-content-metrics`.
- The Free plan runs scheduled Functions at most daily. Usage is metered per organization, and the
  Function's Sanity reads and writes count toward the project's API quota.
- To remove it: `npx sanity@latest blueprints destroy`.

## See it in Sanity Studio

`studio/` is a small Studio for this project with:
- **Articles**: each article has a **Performance** tab (pageviews, previous week, % change, week ending, last synced).
- **Content performance**: every article's metrics, biggest drop first.

The Performance tab reads the `contentMetrics` doc from Sanity; the browser never calls PostHog or sees its key.

One-time setup: in [sanity.io/manage](https://www.sanity.io/manage) → your project → **API → CORS origins**,
add `http://localhost:3333` with **Allow credentials** ticked.

```bash
cd studio
npm install
npm run dev
```

Open http://localhost:3333 and log in with your Sanity account. To get a shareable hosted link instead,
run `npx sanity deploy` (needs a project admin login).

## What the sync writes

One document per article, always with the same id, so each sync replaces it:

```json
{
  "_id": "contentMetrics.article-demo-01",
  "_type": "contentMetrics",
  "article": { "_type": "reference", "_ref": "article-demo-01", "_weak": true },
  "pageviews": 220,
  "pageviewsPrevPeriod": 400,
  "changePct": -45,
  "periodEnd": "2026-12-02",
  "dataAsOf": "2026-12-03T23:36:01Z",
  "source": "posthog",
  "syncedAt": "2026-12-03T10:00:00.000Z"
}
```

## Behaviour worth knowing

- **One PostHog call per sync**, using the Endpoints API, not the ad-hoc Query API.
- **Dates come from PostHog.** `periodEnd` is the last day PostHog counted at its last refresh, not the
  day the sync ran, so the label is always accurate. The sync warns if that date is more than 2 days old.
- **On demand:** `npm run sync` can be run at any time. It re-reads PostHog's latest pre-computed result,
  so it won't show newer numbers than PostHog's last refresh.
- **Articles with no traffic** still get a doc with `0` pageviews.
- **If the Endpoint returns no rows**, the sync stops and writes nothing; that usually means tracking broke.
- **Errors:** a 429 or 5xx is retried once (honouring `Retry-After`); 401/403/404 stop with a hint.
- **Metrics never touch the article itself**, so the sync doesn't trigger article webhooks or edit history.

## POC limits

The scheduled Function has been tested locally but not deployed from this repo, the Studio is only for
local viewing, and there's no monitoring beyond the Function's logs. The spec covers what production needs.

## Cleaning up

Synthetic PostHog events carry `synthetic: true`. Demo Sanity docs have ids `article-demo-*`
and `contentMetrics.article-demo-*`.
