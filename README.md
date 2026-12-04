# Sanity × PostHog: article performance in Sanity (POC)

Editors work in Sanity but can't see how their articles perform; that data lives in PostHog.
This proof of concept syncs **pageviews per article** from PostHog into Sanity,
so performance sits next to the content.

```
Website ──pageviews tagged with sanity_document_id──▶ PostHog
PostHog Endpoint (pre-computed daily) ──1 API call──▶ sync (npm run sync)
sync ──createOrReplace contentMetrics.<articleId>──▶ Sanity ──▶ Studio Performance tab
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
| `scripts/sync.js` + `src/sync.js` | **The integration.** Runs the Endpoint, writes one `contentMetrics` doc per article (`--dry-run` to preview) |
| `scripts/seed-posthog.js --days N` | Tops up only the last N days, e.g. before a demo (re-running the full seed would double-count) |
| `scripts/report.js` | Prints what an editor would see, biggest drop first |
| `src/` | Sync logic, PostHog calls, metric logic, plus env config, Sanity client and demo data |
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

## Scope: what's built, what I cut, what's next

**Built:** the full path from tagged pageviews to a Performance tab in the Studio. PostHog Endpoint, sync (with
safety checks and skip-unchanged), Sanity metrics docs, Studio tab and ranked list, tests.

**Cut, and why:**

| Cut | What it is | Why cut |
|---|---|---|
| Deployed scheduled Function | Runs the sync automatically on the customer's schedule | The sync logic is built to move into a Function unchanged. Deploying adds org setup, not new evidence. |
| Packaged plugin and settings screen | Installable Studio plugin where customers enter their PostHog details | Packaging, not new behaviour. The local Studio shows the same UI. |
| Status document | Records each sync's result so the Studio can show "Last sync failed: 401, check the key" | Only needed once the sync runs unattended. In the POC, errors show in the terminal. |
| "Needs attention" flag | Labels articles that cross a rule, e.g. down 30% with 100+ views | Every customer would want a different rule. The ranked list already puts drops first. |
| Unique visitors | Counts people, not pageviews | Unconfirmed whether PostHog's Endpoint materialization supports unique counts (open question in the spec). |
| Other content types | Performance tabs on posts, landing pages, docs, not just `article` | One type proves the flow. PostHog needs no change; only the plugin settings and the sync's query would. |

**Next, in order:**
1. Deploy the sync as a scheduled Function on a customer-like org and add the status doc.
2. Package the Studio plugin with its settings screen.
3. Confirm Endpoints' post-beta pricing with PostHog, then pilot with 3 customers.

## Cleaning up

Synthetic PostHog events carry `synthetic: true`. Demo Sanity docs have ids `article-demo-*`
and `contentMetrics.article-demo-*`.
