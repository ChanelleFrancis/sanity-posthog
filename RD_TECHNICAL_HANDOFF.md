# R&D technical handoff: Sanity × PostHog article performance

For the R&D engineers building the production integration. The prototype works end to end; the sync runs by hand for now. Customer setup: [PostHog setup guide](POSTHOG_SETUP.md).

---

## 1. The problem

**Who:** editors and content marketers on Sanity sites that use PostHog.

**Today:** editors decide what to update in Sanity, but traffic numbers live in PostHog. They're organized by URL, not by article, and often owned by another team. "Which articles are losing traffic?" usually means asking an analyst.

**With this integration:** every article gets a **Performance** tab showing this week's pageviews, last week's and the % change. A **Content performance** list ranks all articles, biggest drop first.

**An add-on to existing document types.** The customer picks which of their own types get it (`post`, `landingPage` and so on). It adds a Performance tab and a linked metrics document beside each one, and never changes the type's fields. The link is the document `_id`, which every type has, so it works with any type. The prototype uses a demo `article` type.

**Why build it:**
- **Many customers have this problem:** almost every Sanity customer with a website.
- **Nobody solves it yet:** PostHog's [Sanity source](https://posthog.com/docs/data-pipelines/sources/sanity) pulls content *into* PostHog. Nothing sends performance back to editors.
- **Easy to adopt:** customers add one field to the pageviews they already send.
- **Good for PostHog:** editors rely on it daily, so PostHog is harder to replace.

**Considered instead:** Google Search Console. Dropped because there was no real site data to demo with.

**How we'd know it works:** editors open the tab weekly, and fix dropping articles sooner.

## 2. How it works

```mermaid
flowchart LR
  W["Website<br/>pageviews + article ID"] --> P["PostHog<br/>saved query"]
  P -- "1 call per run" --> F["Sanity Function<br/>runs on a schedule"]
  F --> S[("Sanity<br/>1 metrics doc per article")]
  S --> E["Studio<br/>Performance tab"]
```

**We copy the numbers on a schedule instead of asking PostHog live.** Asking live would mean one PostHog call every time an editor opens an article, and a PostHog key in the browser. A scheduled copy makes one call per run and keeps the key on the server.

**Schedule:** each customer sets the cadence (for example hourly, daily or weekly). Daily by default. How often it can run depends on their Sanity plan: daily on Free, hourly on Growth, every minute on Enterprise. Our numbers use whole days, so running more than daily needs a different query.

## 3. APIs

| API | What for | Why |
|---|---|---|
| **PostHog Endpoints** | Get pageviews per article | A saved query the customer can see in PostHog. One call returns every article. The key can only read this query. |
| **Sanity Mutations** | Write the metrics docs | 100 docs per transaction |
| **Sanity GROQ** | Read articles and current metrics | To fill in articles with no traffic and skip unchanged docs |
| **Sanity scheduled Functions** | Run the sync in production | Nothing for the customer to host |

**Not used:** PostHog's Query API (PostHog says it's "not an export mechanism", and it needs a broader key), batch exports (only write to data warehouses) and webhooks (one call per pageview).

## 4. Data model

**In PostHog:** each pageview gets a `sanity_document_id` field. The customer's site already loads the article from Sanity, so it has the ID; their developer adds it to the pageview in the article template. Steps and a Next.js example: [PostHog setup guide](POSTHOG_SETUP.md).

The saved query returns one row per article: pageviews for the last 7 days, the 7 days before, and the end date.

**In Sanity:** one metrics document per article. Its ID is built from the article's ID, so each sync replaces it instead of adding new ones:

```json
{
  "_id": "contentMetrics.article-123",
  "article": { "_ref": "article-123", "_weak": true },
  "pageviews": 220, "pageviewsPrevPeriod": 400, "changePct": -45,
  "periodEnd": "2026-12-02", "syncedAt": "2026-12-04T06:00:02Z"
}
```

- **Kept separate from the article,** so syncing never edits content or triggers publish webhooks.
- **One doc per article, not per day,** so the count stays small (the Free plan allows 10,000 docs).
- **A weak reference,** so deleting an article is never blocked.
- **The date comes from PostHog,** not the sync, so it's always labeled correctly.

## 5. Keys and identity

| Key | Where it lives | What it can do |
|---|---|---|
| PostHog personal key (`phx_`) | The Function's settings (prototype: `.env`) | Read this one query |
| Sanity token | Created when the Function is deployed (prototype: `.env`) | Write to the project |
| PostHog project key (`phc_`) | Customer's website, already there | Send events only; it's public |

**Matching records:** we match on the Sanity document ID, not the URL. URLs change and one article can have several; the ID never changes. Draft IDs are merged into the published article.

## 6. When things go wrong

| Situation | What happens |
|---|---|
| PostHog returns nothing | Write nothing. Tracking is probably broken; don't wipe every article to 0. |
| PostHog busy (429 / 5xx) | Retry once, then stop. The next run catches up. |
| Wrong key or name (401 / 403 / 404) | Stop with a hint about what to check |
| Data is more than 2 days old | Warn, and still write it with its real date |
| Article has no traffic | Show 0, with no % change |
| Sync runs twice | Nothing changes; unchanged docs are skipped |
| PostHog unreachable or slow | Retry once; give up after 30 seconds |

**Editors see failures:** every run saves its result to a private status doc (`posthogPerformance.status`). When the last run failed, the Performance tab shows a warning with the reason in plain words (for example "PostHog Endpoint was not found") and notes that the numbers are from the last successful sync. [Screenshot](docs/sync-failed.png).

**R&D must keep this in production:** the scheduled Function writes the status doc on every run, success or failure. Nobody watches a scheduled run, so this is the only way anyone learns it broke. Also add: the same warning on the Content performance list, and a notification to the person who installed it (email or Slack) after repeated failures, since editors may not open the tab for days.

**Limits:** one PostHog call per run is far inside its limit of 240 a minute. Sanity allows 25 writes a second. No caching is needed: the Studio only reads Sanity.

## 7. Security and privacy

- **No personal data reaches Sanity:** only page counts. Visitor details stay in PostHog.
- **Metrics aren't public:** IDs with a dot [need a login to read](https://www.sanity.io/docs/content-lake/ids).
- **No keys in the browser or repo.**
- **Risks:**
  1. The Sanity token can write *every* document. Limiting it needs custom roles (Enterprise only).
  2. The PostHog key belongs to one person and stops working if they leave.
  3. PostHog's Sanity source copies unpublished drafts into PostHog, where anyone with PostHog access can see them.

## 8. Prototype vs. production

**Built:** the full path, from tagged pageviews to the Performance tab.

| | Prototype | Production |
|---|---|---|
| Sync | Run by hand (`npm run sync`) | Scheduled Sanity Function |
| Studio | Local Performance tab | Installable plugin with a settings screen |
| Content | `article` only | Any content type |
| Failed syncs | Warning in the Performance tab | Same, plus the list view and a notification after repeated failures |

**Build next:**
1. Deploy the sync as a scheduled Function.
2. Turn the Studio tab into a plugin with a settings screen.
3. Confirm pricing with PostHog.

**Enhancements:**
- **Create the Endpoint for the customer (look into it if customers want it).** There may be a way to create the Endpoint, with our query, using a token. PostHog's API can create Endpoints, and its `endpoint:write` permission covers only Endpoints, not the rest of the project. PostHog recommends OAuth sign-in for apps like this, so the customer would grant just that access. Decide based on customer feedback.
- **Change the cadence from the plugin.** Today a Function's schedule is fixed at deploy.
- A Refresh button, a "needs attention" flag, unique visitors, more content types.

**Who builds what:**
- **Sanity:** the Function, the plugin, a [PostHog setup guide](POSTHOG_SETUP.md) and support.
- **PostHog:** nothing required. One ask: keep Endpoints after beta, with clear pricing.
- **Customer:** adds the article ID to their pageviews and creates the saved query from our guide.

**Installing today:**
1. Set up PostHog using the guide.
2. Add the plugin to the Studio and fill in the settings.
3. Deploy the Function from the command line and add the PostHog key.

**Goal: the easiest possible install for customers.**
1. The developer adds the plugin to the Studio. This is the only code step.
2. Someone opens the plugin's settings screen and clicks **Connect PostHog**. The Endpoint is created for them (see Enhancements).
3. They pick which document types get the Performance tab, and how often to sync.
4. The first sync runs, and the numbers appear.

The only change on their website is tagging pageviews with the document ID. To get here, Sanity would need to let a plugin set up and schedule a Function without the command line (see Flags for Sanity Product).

## 9. Open questions

1. **Endpoints are in beta.** Free for now; pricing unknown. Confirm with PostHog.
2. **Creating the Endpoint for customers:** do customers find creating it by hand hard, and would they want us to do it? If so, look into creating it with a token (`endpoint:write`, through OAuth), and confirm with PostHog that this is allowed.
3. **Refresh button:** can the Studio start a Function on demand? Unconfirmed.
4. **Unique visitors:** a heavier query; test it on a high-traffic site.
5. **Test with customers:** does the 7-day window work for them? Does the sync cadence suit them? Do editors act on the numbers?

**Flags for Sanity Product:**
- Installing needs a plugin *and* a command-line deploy.
- Scheduled Functions need an org admin to deploy.
- Function keys can only be added after the first deploy.
- Limited-access tokens are Enterprise-only.

---

**Docs:** PostHog [Endpoints](https://posthog.com/docs/endpoints), [Endpoints via MCP](https://posthog.com/docs/endpoints/surfaces/mcp), [API scopes](https://posthog.com/docs/api/scopes), [OAuth](https://posthog.com/docs/api/oauth), [personal API keys](https://posthog.com/docs/api/personal-api-keys), [queries](https://posthog.com/docs/api/queries), [batch exports](https://posthog.com/docs/data-pipelines/batch-exports), [Sanity source](https://posthog.com/docs/data-pipelines/sources/sanity). Sanity [Functions](https://www.sanity.io/docs/compute-and-ai/functions-introduction), [scheduled Functions](https://www.sanity.io/docs/functions/scheduled-function-quickstart), [env vars](https://www.sanity.io/docs/functions/function-env-vars), [limits](https://www.sanity.io/docs/content-lake/technical-limits), [IDs](https://www.sanity.io/docs/content-lake/ids), [roles](https://www.sanity.io/docs/user-guides/roles).
