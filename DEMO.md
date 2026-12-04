# 5-minute demo script

Goal: show the full flow (PostHog → Sanity → editor) live, and make one design choice land.

## The day before

PostHog data was seeded for **19 Nov – 2 Dec 2026**. "Last 7 days" moves with the calendar, so top it up
the **day before the review**, which gives PostHog's daily refresh time to pick it up:

```bash
npm run seed:posthog -- --days N   # N = number of days since 3 Dec 2026
```

Numbers will differ a little from the ones below because days move between "last week" and "previous week".
The story is the same.

Then check:
- [ ] `npm run sync` prints a "Data covers the 7 days up to …" line with **yesterday's** date
- [ ] Studio runs at http://localhost:3333 and you're logged in
- [ ] Tabs open: PostHog (Endpoint page), Studio, a terminal in the repo
- [ ] Backup: screenshots of the Studio Performance tab and the Content performance list, in case the network fails

## Running order

**0:00 – The problem (30s)**
> "Editors decide what to update in Sanity, but performance data lives in PostHog, keyed by URL and
> owned by another team. This integration puts per-article performance inside the Studio."

**0:30 – PostHog (60s)**
- Show one `$pageview` event with the `sanity_document_id` property.
  > "The one change on the customer's site: tag pageviews with the Sanity document ID. Slugs change, IDs don't."
- Show the `sanity_content_metrics` Endpoint: the SQL and the **1 day** materialization.
  > "PostHog pre-computes this once a day. We never run ad-hoc queries against the customer's PostHog."

**1:30 – The sync (60s)**
```bash
npm run sync
```
Point at:
- "Data covers the 7 days up to …" → the date comes **from PostHog**, not from the sync's own clock
- "PostHog rows: 9 | articles: 10" → one API call for all articles; the article with no traffic still gets a record

**2:30 – Studio (75s)**
- **Content performance** list: biggest drop first.
- Open *Getting started with structured content* → **Performance** tab: 220 views, 400 before, **−45%**,
  week ending, data as of, last synced.
  > "The browser reads this from Sanity. It never calls PostHog and never sees a PostHog key."
- Open *Draft-quality post nobody has found yet* → 0 views, "No baseline".

**3:45 – Run it again (30s)**
```bash
npm run sync
```
> "changed: 0. Unchanged records aren't rewritten, so no edit history and no webhook calls.
> Metrics live in their own document, never on the article, so publishing workflows aren't affected."

**4:15 – One design choice (30s)**
> "We sync once a day instead of calling PostHog live from the Studio. Editors don't need minute-by-minute
> numbers, PostHog's query limits are shared with the customer's own dashboards, and a live call would
> put a PostHog key in the browser."

**4:45 – Hand-off line (15s)**
> "In production the sync runs as a scheduled Sanity Function, on a schedule each customer picks (daily by default):
> same code, no servers for the customer. The Performance tab becomes an installable plugin.
> Install is a 30-minute developer task: set up PostHog from our guide, add the plugin, deploy the Function.
> The spec covers what each side builds."

## If they ask "how would a customer install this?"

Two parts, because a Studio plugin can't deploy a Function:
1. **PostHog:** follow [POSTHOG_SETUP.md](POSTHOG_SETUP.md): tag pageviews, create the Endpoint, create a read-only key.
2. **Studio:** `npm install` the plugin, add it to `sanity.config.js`, fill in region, project and Endpoint name.
3. **CLI (org admin):** deploy the Blueprint with their schedule, then add the PostHog key with `sanity functions env add`.
4. **Check:** the plugin shows the last run's status ("Last sync failed: 401, check the PostHog key").

> "The key never goes into the Studio or a document, only into the Function's environment. That's also why
> the Studio can't test the connection itself: the Function reports its status and the plugin displays it."

Honest gaps, if pushed: it's not one click, deploys need an org admin, and an on-demand Refresh button depends
on whether the Studio can trigger the Function, which is still open.

## If something breaks

| Symptom | Likely cause | What to say / do |
|---|---|---|
| PostHog 401 | Key or scope | Switch to screenshots; "the key needs only `endpoint:read`" |
| "Endpoint returned no rows" | No events in the last 14 days | "That's the safety check: it refuses to zero everything out." Show screenshots. |
| Warning: data covers up to an older date | PostHog refresh behind | "That's the staleness warning working." Continue. |
| Studio won't log in | CORS origin missing | Show the screenshots; the sync output in the terminal still proves the flow |
