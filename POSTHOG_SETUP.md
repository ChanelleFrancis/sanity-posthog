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

Your site already loads the article from Sanity to render the page, so it already has the ID (`article._id`). This is a one-time change to your site's code, not per article.

**Example: Next.js (App Router)**

```jsx
// components/TrackPageview.jsx
'use client'
import { useEffect } from 'react'
import posthog from 'posthog-js'

export function TrackPageview({ documentId }) {
  useEffect(() => {
    posthog.capture('$pageview', documentId ? { sanity_document_id: documentId } : {})
  }, [documentId])
  return null
}
```

```jsx
// app/blog/[slug]/page.jsx: the article template
const article = await client.fetch(`*[_type == "article" && slug.current == $slug][0]{ _id, title, body }`, { slug })

return (
  <>
    <TrackPageview documentId={article._id} />
    {/* ...the rest of the page */}
  </>
)
```

Add `<TrackPageview />` without an ID to your other pages, so they still count as pageviews.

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
