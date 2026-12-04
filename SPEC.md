# Sanity × PostHog: article performance in the Studio

**Technical spec and R&D handoff** · Status: working prototype; the sync runs on demand, scheduling is specified below · Demo: [DEMO.md](DEMO.md)

---

## 1. Problem and why it's worth building

**Who:** editors and content marketers on Sanity projects that publish web content and use PostHog.

**Today:** editors decide what to update in Sanity, but traffic data lives in PostHog. It's keyed by URL, not by document, and is often owned by another team. "Which articles are losing traffic?" means a context switch, a URL-to-document lookup and often a request to an analyst.

**With this integration:** each article gets a **Performance** tab in the Studio showing pageviews, the previous period and the % change. A **Content performance** list ranks all articles by change.

**Why this one:** **reach**, because almost every Sanity customer with a website has this problem. **A real gap**: PostHog's [Sanity source](https://posthog.com/docs/data-pipelines/sources/sanity) imports content into PostHog, but nothing brings performance back to editors. **Low adoption cost**: one extra property on pageviews customers already send.

**Why PostHog would want it:** retention (editors depend on the tab daily, so PostHog is harder to replace), a repeatable paid workload for Endpoints once out of beta, and PostHog data in front of content teams. It adds no new events, so the value to PostHog is retention and reach, not usage revenue.

**Success:** the share of installs where editors open the Performance tab weekly, and the time from a traffic drop to an article edit.

## 2. Architecture and data flow

```mermaid
flowchart LR
  W["Website<br/>$pageview + sanity_document_id"] --> P["PostHog Endpoint<br/>pre-computed on a schedule"]
  P -- "1 API call per run" --> F["Scheduled Sanity Function<br/>customer-set schedule"]
  F -- "changed docs only" --> S[("Sanity dataset<br/>1 contentMetrics doc per article")]
  S --> E["Studio<br/>Performance tab + list"]
```

**Pattern: a scheduled sync of aggregates, not live calls from the Studio.** A live call would cost one PostHog request per article view, compete with the customer's own dashboards for rate limits, and put a PostHog key in the browser (or need a proxy). The sync costs one call per run, keeps the key server-side, and the Studio reads only Sanity.

**Schedule: set per customer at install.** Daily by default, about an hour after PostHog's refresh, in the customer's timezone (Blueprints support `timezone`). Three things bound the choice:

| Constraint | Effect |
|---|---|
| Sanity plan | Scheduled Functions run at most daily (Free), hourly (Growth), every minute (Enterprise) |
| PostHog refresh | 15m, 30m, 1h, 6h, 12h, 1d or 7d. Match the sync to it; syncing more often re-reads the same numbers. |
| Metric window | Whole-day windows (the POC) change once a day. Sub-daily schedules need a rolling 7×24h window. |

Each run costs one PostHog call, one Function invocation, and Sanity reads and writes against the project's API quota. Changing the schedule means redeploying the Blueprint.

## 3. APIs used and why

| API | Used for | Why |
|---|---|---|
| **PostHog Endpoints** `POST /api/environments/{id}/endpoints/{name}/run` | Read per-article pageviews | Pre-computed saved query. Higher limits (1,200/min, 10 concurrent) and the key needs only `endpoint:read`. *Rejected:* the Query API (PostHog calls it "not an export mechanism"; 240/min, 3 concurrent), batch exports (warehouse targets only) and webhooks (one call per event). |
| **PostHog capture** `POST /batch/` | Demo traffic only | Accepts back-dated events (`historical_migration`) |
| **Sanity Mutations** | Write metrics docs | Transactions of 100, well under 4 MB per request |
| **Sanity GROQ** | Read articles and existing metrics | Zero-fill articles, skip unchanged docs |
| **Scheduled Functions + Blueprints** | Run the sync (production) | Nothing for the customer to host; the Blueprint manages the robot token |

## 4. Data model

**PostHog:** the customer adds `sanity_document_id` to `$pageview`. The Endpoint returns one row per document: `document_id, pageviews (last 7 whole days), pageviews_prev (7 days before), period_end`.

**Sanity:** one document per article, with a deterministic ID, replaced on each sync:

```json
{
  "_id": "contentMetrics.article-123", "_type": "contentMetrics",
  "article": { "_type": "reference", "_ref": "article-123", "_weak": true },
  "pageviews": 220, "pageviewsPrevPeriod": 400, "changePct": -45,
  "periodEnd": "2026-12-02", "dataAsOf": "2026-12-03T23:36:01Z",
  "source": "posthog", "syncedAt": "2026-12-04T06:00:02Z"
}
```

- **Separate from the article:** no edits, history entries or webhook triggers on content.
- **One doc per article, not per day:** the count can't exceed the article count (Free plan: 10,000 docs). Trends stay in PostHog.
- **Weak reference:** deleting an article is never blocked.
- **Dates come from PostHog,** so a sync on any schedule can't mislabel the data.

## 5. Authentication and identity

| Credential | Lives in | Access |
|---|---|---|
| PostHog personal API key (`phx_`) | Function env var (`sanity functions env add`); POC: `.env` | `endpoint:read`, one project |
| Sanity robot token | Created by the Blueprint at deploy; POC: project token in `.env` | Editor |
| PostHog project token (`phc_`) | Customer's website, already there | Public, capture only |

**Identity mapping** uses the document ID, not the URL: slugs change and locales multiply URLs. `drafts.` prefixes are stripped. **Fallback** for sites that can't tag events: join `$pathname` to slugs via PostHog's Sanity source. It needs per-customer URL rules and loses history on slug changes, so it's spec-only.

## 6. Failure modes, limits and caching

| Situation | Behavior |
|---|---|
| Endpoint returns 0 rows | Write nothing. Tracking probably broke; don't zero every article. |
| PostHog 429 / 5xx | Retry once honoring `Retry-After`, then fail. The next run recovers. |
| 401 / 403 / 404 | Fail with a hint (key, scope, Endpoint name) |
| `period_end` over 2 days old | Warn; write, labeled with the real date |
| Article with no events | Doc with 0 and `changePct: null` |
| IDs in PostHog not in Sanity | Ignored and logged |
| Re-run | Idempotent; unchanged docs are skipped |

**Caching:** PostHog's materialization is the cache; each call reads stored results. **Limits:** our query caps at 50k rows (`hasMore` flags more) · Sanity 25 mutations/s · Function timeout up to 60s.

## 7. Security and privacy

- **No personal data reaches Sanity:** only per-document counts. Visitor IDs, IPs and person properties stay in PostHog.
- **Metrics aren't public:** IDs containing a dot [need auth to read](https://www.sanity.io/docs/content-lake/ids), even in a public dataset.
- **No secrets in the browser or repo:** the Studio reads only Sanity; `.env` is git-ignored.
- **Leak points:** (1) the robot token can write *all* documents; narrowing it needs custom roles (Enterprise only). (2) A personal PostHog key dies with its owner's account; move to project secret keys (beta) at GA. (3) PostHog's Sanity source copies drafts and release versions into PostHog, exposing embargoed content to PostHog users.
- **Consent:** the property adds no personal data, but capture stays under the customer's consent setup.

## 8. Prototype vs. production

| Area | Prototype | Production |
|---|---|---|
| Runtime | `npm run sync` on demand; dependency-free logic | Scheduled Function per customer, own robot token, alerting on failed runs |
| Studio | Local Performance tab and list | Installable plugin with a settings screen |
| Content | `article`, 7 vs 7 days, <50k docs | Configurable types, datasets, locales; 7 and 28 days; paginate with `hasMore` |
| Cleanup | Orphaned metrics remain | Delete orphans on sync |
| Endpoint | Created by hand | Same, via Sanity's [setup guide](POSTHOG_SETUP.md); plugin verifies it at install |
| Later | | Refresh button; optional "needs attention" flag (possibly niche) |

**Who builds what.** **Sanity** builds and owns the Function, the plugin, the [PostHog setup guide](POSTHOG_SETUP.md) and support; customers create the Endpoint, so Sanity never holds a PostHog key that can change anything. **PostHog's one ask:** keep Endpoints supported after beta, with clear pricing. **The customer** tags pageviews.

**First to drop:** the settings screen (hard-code config) and the Refresh button.

## 9. Open questions, risks and next validations

1. **Endpoints are in beta** (free for now, pricing unknown). Confirm GA timeline and pricing with PostHog. Fallback: batch exports for warehouse customers.
2. **Setup friction:** measure how many installs stall at creating the Endpoint. If many, create it via API, which needs a broader key.
3. **Build the Function** on a customer-like org: it's org-scoped (explicit robot token, project and dataset), the PostHog key is added after first deploy, and JS Functions aren't bundled.
4. **Unique visitors:** bucketed materialization doesn't support unique counts; check standard materialization.
5. **Validate with 3–5 customers:** is 7 days the right default, and do editors act on it?

**Flags for Sanity Product:** scheduled Functions are org-scoped, so deploys need org admin · env vars can only be set after first deploy · schedules are fixed at deploy, so a plugin can't change them at runtime · least-privilege tokens are Enterprise-only.

---

**Docs:** PostHog [Endpoints](https://posthog.com/docs/endpoints), [materialization](https://posthog.com/docs/endpoints/materialization.md), [rate limits](https://posthog.com/docs/endpoints/rate-limits), [queries](https://posthog.com/docs/api/queries), [capture](https://posthog.com/docs/api/capture), [batch exports](https://posthog.com/docs/data-pipelines/batch-exports), [Sanity source](https://posthog.com/docs/data-pipelines/sources/sanity). Sanity [Functions](https://www.sanity.io/docs/compute-and-ai/functions-introduction), [scheduled Functions](https://www.sanity.io/docs/functions/scheduled-function-quickstart), [env vars](https://www.sanity.io/docs/functions/function-env-vars), [robot tokens](https://www.sanity.io/docs/functions/robot-tokens-with-functions), [limits](https://www.sanity.io/docs/content-lake/technical-limits), [IDs](https://www.sanity.io/docs/content-lake/ids), [roles](https://www.sanity.io/docs/user-guides/roles).
