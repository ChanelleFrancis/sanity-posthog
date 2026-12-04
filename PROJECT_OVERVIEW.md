# Project overview

## The problem

- Editors decide what to update in Sanity, but traffic numbers live in PostHog.
- PostHog organizes them by URL, not by article, and another team often owns them.
- So "which of my articles are losing readers?" rarely gets answered.

## How it works

**It's an add-on to the customer's existing document types.** They choose which types get it. It adds a Performance tab and a linked metrics document beside each one, and never changes the type itself.

1. **The website tags each pageview** with the Sanity document ID. The site already loads the article from Sanity, so it has the ID. It's a one-time change to the article template.

   ![A $pageview event in PostHog with sanity_document_id](docs/posthog-pageview.png)
2. **A saved query in PostHog (an Endpoint)** counts pageviews per article: the last 7 days and the 7 days before.

   ![The sanity_content_metrics Endpoint in PostHog](docs/posthog-endpoint.png)
3. **The sync makes one call** to that Endpoint for all articles, and writes one metrics document per article into Sanity. *(Run `npm run sync`.)*
   - The date comes from PostHog, so the numbers are always labeled correctly.
   - Articles with no traffic still get a record, showing 0.
   - If PostHog returns nothing, it writes nothing, so it can't wipe every article to zero.
4. **Editors see it in the Studio:** a Performance tab on each article and a list ranked by biggest drop.
   - The browser only reads Sanity. It never calls PostHog or sees a PostHog key.

   ![The Performance tab in Sanity Studio](docs/studio-performance.png)
5. **Running it again changes nothing.** Unchanged records are skipped, and metrics never sit on the article itself, so there's no edit history and no webhooks firing. *(Run `npm run sync` again: `changed: 0`.)*

**If a sync fails:** the Performance tab shows a warning with the reason in plain words, for example "PostHog Endpoint was not found", and says the numbers are from the last successful sync. Editors never silently see stale numbers.

![Performance tab after a failed sync](docs/sync-failed.png)

**Why sync instead of calling PostHog live:** one call per run instead of one per article view, and the PostHog key stays on the server, not in the browser.

## What's left for R&D

1. **Run the sync automatically** as a scheduled Sanity Function, on a cadence each customer sets.
2. **Turn the Studio tab into an installable plugin** with a settings screen for the customer's PostHog details.
3. **Confirm with PostHog** that Endpoints stay available after beta, and how they'll be priced.

**Installing:** set up PostHog from our guide, add the plugin, deploy the Function. A plugin can't deploy a Function, so it's not one click.

## Improvements

- **Customer-set cadence:** hourly, daily or weekly, depending on their Sanity plan (hourly needs Growth). Today the schedule is fixed when the Function is deployed, so changing it from the plugin would need Sanity to support that.
- **Create the PostHog Endpoint for the customer:** PostHog's API can create Endpoints, and its `endpoint:write` permission only covers Endpoints, not the rest of the project. With PostHog's recommended OAuth sign-in, the customer approves just that access, and setup drops to "connect PostHog".
- **Refresh button:** let an editor pull the latest numbers on demand.
- **Needs-attention flag:** highlight articles that drop past a rule the customer sets.
- **Unique visitors:** count people, not just pageviews.
- **More content types:** landing pages, docs and product pages, not just articles.

## If they ask

- **Who builds what?** Sanity builds and supports everything. PostHog's one ask: keep Endpoints after beta, with clear pricing. The customer tags their pageviews.
- **Privacy?** Only page counts reach Sanity. No visitor data leaves PostHog.
- **What would you flag to Sanity Product?** Installing needs a plugin *and* a command-line deploy, Functions need an org admin, and limited-access tokens are Enterprise-only.

## Before the demo

Top up the fake traffic the day before: `npm run seed:posthog -- --days N`, where N is the number of days since 4 Dec 2026. Then run `npm run sync`, and take screenshots of the Studio as a backup.
