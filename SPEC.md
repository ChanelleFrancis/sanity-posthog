# Sanity × PostHog: article performance in the Studio

**Technical spec and R&D handoff** · Status: working prototype (POC); the sync runs on demand, scheduling is specified below · Repo: this one · Demo: [DEMO.md](DEMO.md)

---

## 1. Problem and why it's worth building

**Who:** editors and content marketers on any Sanity project that publishes web content and uses PostHog.

**Today:** they decide what to update in Sanity, but traffic data lives in PostHog. It's keyed by URL, not by document, and is often owned by another team. "Which of my articles are losing traffic?" means a context switch, a URL-to-document lookup and, often, a request to an analyst.

**With this integration:** every article shows its pageviews, the previous period and the % change in a **Performance** tab in the Studio. A **Content performance** list ranks all articles by change.

**Why this one:**
- **Reach.** Almost every Sanity customer with a website has this problem. It isn't a one-customer build.
- **A real gap.** PostHog already has a [Sanity → PostHog source](https://posthog.com/docs/data-pipelines/sources/sanity) that imports content into its warehouse. Nothing brings performance back to editors. This closes the loop.
- **Low cost to adopt.** The customer adds one property to the pageviews they already send.

**How we'd know it worked:** the share of installs where editors open the Performance tab weekly, time from a traffic drop to an article edit, and PostHog adoption among content teams (new seats from marketing).

## 2. Architecture and data flow

```mermaid
flowchart LR
  W["Customer website<br/>posthog-js $pageview<br/>+ sanity_document_id"] --> P["PostHog<br/>Endpoint: sanity_content_metrics<br/>pre-computed on a refresh schedule"]
  P -- "1 API call per run" --> F["Sanity Function<br/>customer-set schedule<br/>(default daily)"]
  F -- "createOrReplace<br/>changed docs only" --> S[("Sanity dataset<br/>one contentMetrics doc per article")]
  S --> E["Studio<br/>Performance tab +<br/>Content performance list"]
```

**Pattern: a scheduled sync of aggregates, not live calls from the Studio.**

| | Scheduled sync (chosen) | Live call from the Studio |
|---|---|---|
| Freshness | Set per customer: daily by default, down to hourly or faster on paid Sanity plans | Live |
| PostHog cost and limits | 1 call per run per project | 1 call per article view; competes with the customer's own dashboards |
| Secrets | PostHog key stays server-side | Key in the browser, or a proxy service to run |
| Studio speed | Reads Sanity: fast and cached | Waits on PostHog |

### Sync schedule: set per customer

Each customer picks how often the sync runs, at install. Three things bound the choice:

| Constraint | Effect |
|---|---|
| **Sanity plan** ([Functions limits](https://www.sanity.io/docs/compute-and-ai/functions-introduction)) | Scheduled Functions run at most **daily on Free, hourly on Growth, every minute on Enterprise** |
| **PostHog Endpoint refresh** | 15 min, 30 min, 1 h, 6 h, 12 h, **1 day** (default) or 7 days. **Match the sync to it**: syncing more often than PostHog refreshes reads the same numbers. |
| **Metric window** | Whole-day windows (the POC) only change once a day. Sub-daily schedules need a **rolling 7×24h window**, with `period_end` as a timestamp. |

**Defaults:** daily, about an hour after PostHog's refresh, in the customer's timezone (Blueprints support a `timezone`). **Changing the schedule** means redeploying the Blueprint. How a plugin would let customers do that without the CLI is an open question (see the Product flags). **Cost scales with frequency:** each run is one PostHog call, one Function invocation, plus Sanity reads and writes against the project's API quota.

## 3. APIs used and why

| API | Used for | Why this one |
|---|---|---|
| **PostHog Endpoints** `POST /api/environments/{id}/endpoints/{name}/run` | Read per-article pageviews | A saved query PostHog **pre-computes** on a schedule. Higher limits (1,200/min, 10 concurrent) than ad-hoc queries, and the key only needs `endpoint:read`. *Rejected:* the Query API ("not an export mechanism", 240/min, 3 concurrent, shared budget), batch exports (warehouse-only, no HTTP target) and webhooks (one call per event). |
| **PostHog capture** `POST /batch/` | Synthetic demo traffic only | Accepts back-dated events with `historical_migration: true` |
| **Sanity Mutations** (`@sanity/client` transactions) | Write metrics docs | Atomic batches of 100, under the 4 MB request limit |
| **Sanity GROQ** | Read articles and existing metrics | Needed to zero-fill articles and skip unchanged docs |
| **Sanity scheduled Functions + Blueprints** (production) | Run the sync on the customer's schedule | No infrastructure for the customer to host. The robot token is managed by the blueprint. |

## 4. Data model

**PostHog side.** The customer adds `sanity_document_id` to `$pageview`. The Endpoint returns one row per document:
`document_id, pageviews (last 7 whole days), pageviews_prev (7 days before), period_end`.

**Sanity side.** One document per article, with a **deterministic ID**, replaced on each sync:

```json
{
  "_id": "contentMetrics.article-123",
  "_type": "contentMetrics",
  "article": { "_type": "reference", "_ref": "article-123", "_weak": true },
  "pageviews": 220, "pageviewsPrevPeriod": 400, "changePct": -45,
  "periodEnd": "2026-12-02", "dataAsOf": "2026-12-03T23:36:01Z",
  "source": "posthog", "syncedAt": "2026-12-04T06:00:02Z"
}
```

**Why this shape:**
- **Separate from the article.** No edits, history entries, publish events or webhook triggers on the content itself.
- **One doc per article, not per day.** The count can't grow past the article count (the Free plan caps a project at 10,000 docs). Trends stay in PostHog.
- **A weak reference.** Deleting an article is never blocked.
- **Dates come from PostHog.** `periodEnd` and `dataAsOf` come from PostHog, so a sync on a different schedule can't mislabel the data.

## 5. Authentication and identity

| Credential | Lives in | Access |
|---|---|---|
| PostHog personal API key (`phx_`) | Production: Sanity Functions env var (`sanity functions env add`). POC: local `.env` | `endpoint:read`, one project |
| Sanity robot token | Production: created by the Blueprint at deploy and passed to the Function at runtime. POC: a project token in a local `.env` | Editor on the project |
| PostHog project token (`phc_`) | Customer's website (already there) | Public; capture only |

**Identity mapping** uses the **document ID**, not the URL. Slugs change, and locales and redirects multiply URLs; IDs don't. Any `drafts.` prefix is stripped. **Fallback** for sites that can't tag events: join `$pathname` to slugs via PostHog's Sanity warehouse source. It needs per-customer URL rules and loses history on slug changes, so it's spec-only.

## 6. Failure modes, limits and caching

| Situation | Behavior |
|---|---|
| Endpoint returns **0 rows** | Stop and write nothing. It usually means tracking broke, so don't zero every article. |
| PostHog 429 / 5xx | Retry once, honoring `Retry-After`; then fail the run. The next scheduled run recovers. |
| 401 / 403 / 404 | Fail with a hint (key, scope, Endpoint name) |
| PostHog refresh stuck | Warn when `period_end` is more than 2 days old; still write, labeled honestly |
| Articles with no events | Metrics doc with 0, `changePct: null` |
| IDs in PostHog not in Sanity | Ignored and logged |
| Re-running the sync | Idempotent. Unchanged docs are skipped (`changed: 0`). |

**Caching:** PostHog's materialization *is* the cache. A 24h refresh means our call reads stored results. Without it, each call runs live under standard API limits. **Limits to respect:** Endpoint run 1,200/min · our query caps at 50k rows (`hasMore` in the response flags more) · Sanity 25 mutations/s per IP, 4 MB per mutation · Function timeout 60s (default 10s) · Function's Sanity calls count toward the project's API quota.

## 7. Security and privacy

- **No personal data crosses into Sanity.** Only page-level counts per document. Visitor IDs, IPs and person properties stay in PostHog.
- **Metrics aren't public.** IDs containing a dot are [only readable with auth](https://www.sanity.io/docs/content-lake/ids), even in a public dataset.
- **No secrets in the browser or the repo.** The Studio reads Sanity only. `.env` is git-ignored.
- **Leak points to watch:**
  1. The Sanity robot token can write **all** documents. Restricting it to `contentMetrics` needs custom roles (Enterprise only).
  2. A personal PostHog key is tied to one user and dies with their account. Use **project secret keys** (beta) when they're generally available.
  3. PostHog's Sanity warehouse source copies **drafts and release versions** into PostHog. Embargoed content becomes visible to anyone with PostHog access.
- **Consent:** the property adds no personal data, but capture itself remains subject to the customer's consent setup.

## 8. Prototype vs. production

| Area | Prototype | Production needs |
|---|---|---|
| Runtime | `npm run sync`, run on demand. The sync logic has no dependencies so it can move into a Function unchanged. | **Scheduled Sanity Function** on a schedule the customer chooses (see below), defined in a Blueprint with its own robot token. Deployed per customer, with alerting on failed runs. |
| Studio | Local Studio with Performance tab and list | Installable **plugin** with a settings screen (region, project, Endpoint, document types) |
| Content types | `article` only | Configurable types, multiple datasets and locales |
| Metrics | Pageviews, 7 vs 7 days | **7 and 28 days** from the same call (28 catches slow decay); configurable windows |
| Scale | Under 50k docs | Paginate with `hasMore` |
| Cleanup | Metrics for deleted articles remain (weak ref) | Delete orphaned metrics docs on sync |
| Endpoint setup | Pasted SQL in PostHog UI | Same, following Sanity's [setup guide](POSTHOG_SETUP.md); the plugin checks the Endpoint responds during install |
| Later features | | **Refresh button** (Studio-to-Function invocation), optional **"needs attention" flag** (opinionated, possibly niche) |

**Who builds what.** Sanity does the heavy lifting.
- **Sanity builds and owns** the scheduled Function, the Studio plugin, a [PostHog setup guide](POSTHOG_SETUP.md) (tagging `sanity_document_id`, the Endpoint's SQL and settings, the read-only key), and support. Customers create the Endpoint themselves, so Sanity never needs a PostHog key that can change anything.
- **PostHog's only ask:** Endpoints stay supported after beta, with clear pricing. Nice to have: project secret keys reaching general availability, a docs link and joint launch.
- **The customer** tags their pageviews.

**First to drop if time is short:** the settings screen (hard-code config) and the Refresh button.

## 9. Open questions, risks and next validations

1. **PostHog Endpoints are in beta** (free while in beta, pricing unknown). *Validate:* GA timeline and pricing with PostHog. *Fallback:* batch exports for warehouse customers.
2. **Setup friction:** customers create the Endpoint by hand from the guide. Measure how many installs stall there. If many do, consider creating it via PostHog's API instead, which would need a key with more access.
3. **Build and deploy the scheduled Function** on a customer-like org. Scheduled Functions are organization-scoped, so the Blueprint must define a robot token (Editor) and set the project and dataset explicitly. The PostHog key is added with `sanity functions env add` after the first deploy. JavaScript Functions aren't bundled, so the sync logic must live in the Function's folder.
4. **Unique visitors:** PostHog's bucketed materialization doesn't support unique counts. Confirm whether standard materialization does.
5. **Validate with 3–5 customers:** is 7 days the right default, and do editors act on the numbers?

**Flags for Sanity Product (found while building):**
- Scheduled Functions are organization-scoped. Every partner needs an explicit robot token and hard-coded project settings, and deploys need org admin.
- Function env vars can only be set by CLI **after** the first deploy. That's friction for a partner's guided install.
- A scheduled Function's timing is fixed at deploy. Letting a plugin change it at runtime (from a settings document) would make customer-set schedules much simpler.
- Least-privilege tokens (custom roles) are Enterprise-only. Every integration on Free/Growth gets full write access.

---

**Docs relied on:** PostHog: [API](https://posthog.com/docs/api), [queries](https://posthog.com/docs/api/queries), [capture](https://posthog.com/docs/api/capture), [Endpoints](https://posthog.com/docs/endpoints), [materialization](https://posthog.com/docs/endpoints/materialization.md), [Endpoint rate limits](https://posthog.com/docs/endpoints/rate-limits), [batch exports](https://posthog.com/docs/data-pipelines/batch-exports), [Sanity source](https://posthog.com/docs/data-pipelines/sources/sanity), [pricing](https://posthog.com/pricing). Sanity: [Functions](https://www.sanity.io/docs/compute-and-ai/functions-introduction), [scheduled Functions](https://www.sanity.io/docs/functions/scheduled-function-quickstart), [Function env vars](https://www.sanity.io/docs/functions/function-env-vars), [robot tokens](https://www.sanity.io/docs/functions/robot-tokens-with-functions), [technical limits](https://www.sanity.io/docs/content-lake/technical-limits), [mutations](https://www.sanity.io/docs/http-reference/mutation), [IDs](https://www.sanity.io/docs/content-lake/ids), [roles](https://www.sanity.io/docs/user-guides/roles).
