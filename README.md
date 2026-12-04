# Sanity × PostHog: article performance in Sanity

Editors write in Sanity, but their traffic numbers live in PostHog. This prototype copies **pageviews per article** from PostHog into Sanity, so each article shows how it's doing.

It's an add-on to existing document types: it adds a Performance tab and a linked metrics document, and never changes the type itself.

```
Website → PostHog → npm run sync → Sanity → Performance tab in the Studio
```

**Other documents:** [R&D technical handoff](RD_TECHNICAL_HANDOFF.md) · [Partner summary](PARTNER_SUMMARY.md) · [AI usage](AI_USAGE.md) · [Project overview](PROJECT_OVERVIEW.md) · [PostHog setup guide](POSTHOG_SETUP.md)

## What you need

- Node.js 22+
- A Sanity project with an **Editor** token
- A free PostHog project with:
  - the public project key (`phc_…`)
  - a personal API key (`phx_…`) with only the **Endpoint: Read** permission

## Run it

**1. Install and add your keys**

```bash
npm install
cp .env.example .env
```

Fill in `.env`. It's git-ignored.

**2. Add demo articles and fake traffic**

```bash
npm run seed:sanity
npm run seed:posthog
```

Wait a few minutes for PostHog to process the events.

**3. Create the PostHog Endpoint (once)**

In PostHog's SQL editor, paste [`posthog/sanity_content_metrics.sql`](posthog/sanity_content_metrics.sql) and save it as an **Endpoint** named `sanity_content_metrics`.

**4. Sync**

```bash
npm run sync
```

This writes one metrics document per article into Sanity. Run it again and it reports `changed: 0`, because nothing changed.

If a sync fails (for example the Endpoint doesn't exist), the terminal says what to check, and the Performance tab shows a warning until the next successful sync.

**5. Open the Studio**

First, in [sanity.io/manage](https://www.sanity.io/manage) → **API → CORS origins**, add `http://localhost:3333` with **Allow credentials** ticked. Then:

```bash
cd studio
npm install
npm run dev
```

Open http://localhost:3333. Each article has a **Performance** tab, and **Content performance** lists all articles, biggest drop first.

> Running behind a proxy? Use `NODE_USE_ENV_PROXY=1 npm run sync`. You don't need this on a normal machine.

## What's next

1. Run the sync automatically as a scheduled Sanity Function.
2. Turn the Studio tab into an installable plugin with a settings screen.
3. Confirm pricing with PostHog.

**Enhancements:** create the PostHog Endpoint for the customer (with a PostHog sign-in limited to Endpoints), let customers change the sync cadence from the plugin, a Refresh button, a "needs attention" flag, unique visitors, and support for content types besides `article`. See the [R&D technical handoff](RD_TECHNICAL_HANDOFF.md) for details.

## Cleaning up

Fake PostHog events have `synthetic: true`. Demo Sanity documents start with `article-demo-` or `contentMetrics.article-demo-`.
