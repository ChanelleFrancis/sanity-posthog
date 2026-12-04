# PostHog setup guide

What a customer configures in PostHog before turning on the Sanity integration. About 10 minutes.

## 1. Tag your pageviews

Pageviews need to carry the Sanity document ID of the article being viewed.

**If posthog-js captures pageviews automatically** (the default), turn that off and send them yourself,
so each view is counted once:

```js
posthog.init('<project token>', { capture_pageview: false })

// on every page load / route change:
posthog.capture('$pageview', { sanity_document_id: article?._id })   // omit on non-article pages
```

- Use the **published** document ID, e.g. `article-123`, not `drafts.article-123`.
- This sends the same number of events as before, so there's no extra PostHog cost.
- This adds no personal data. It's the same ID that's in your content.
- Don't add the property to automatic pageviews with `before_send`: PostHog [advises against modifying its built-in events](https://posthog.com/docs/libraries/js/usage.md).

## 2. Create the Endpoint

In PostHog, open the **SQL editor**, paste the query from [`posthog/sanity_content_metrics.sql`](posthog/sanity_content_metrics.sql), and run it. You should see one row per article that had traffic.

Save it as an **Endpoint** with these settings:

| Setting | Value | Why |
|---|---|---|
| Name | `sanity_content_metrics` | The integration calls the Endpoint by this exact name |
| Materialization | **On** | PostHog pre-computes the result, so each call reads stored numbers instead of running the query live |
| Refresh | **1 day** (default) | Match it to your sync schedule. With the standard whole-day query, more frequent refreshes add cost without new numbers. For hourly syncs, use a shorter refresh and the rolling-window version of the query. |
| Variables | None | One call returns every article |

**Don't change** the column names (`document_id`, `pageviews`, `pageviews_prev`, `period_end`) or the `WHERE` filters. The integration reads these columns, and the 14-day filter keeps the query small.

## 3. Create a read-only API key

**Settings → Personal API keys → Create**

| Setting | Value |
|---|---|
| Scopes | **Endpoint: Read** only |
| Project access | This project only |

You'll paste this key into the Sanity integration's setup. It can only read this Endpoint's results. It can't change PostHog or read visitor data.

> The key belongs to the person who creates it. If they leave and their PostHog user is deleted, the integration stops. Use a shared admin account, or switch to a project secret key once PostHog makes those generally available.

## 4. Check it

Run the Endpoint from its page in PostHog. You should see your articles with this week's and last week's pageviews, and `period_end` set to yesterday's date.
