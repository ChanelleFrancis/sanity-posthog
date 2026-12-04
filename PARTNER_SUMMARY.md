# Proposal: PostHog performance data inside Sanity

**To:** Product Lead, PostHog Integrations · **From:** Partner Solutions, Sanity

Hi,

You've already built half of a great Sanity integration: your Sanity source brings content into the PostHog warehouse. I'd like to propose the other half, which **brings performance back to the people who write the content.**

**The customer problem.** Content teams on Sanity decide what to update every day, but their traffic data sits in PostHog, keyed by URL and often owned by another team. So "which articles are losing readers?" rarely gets asked, let alone answered.

**What we built.** A working prototype that shows each article's pageviews and week-over-week change in a **Performance** tab inside Sanity's editor. It's powered by **one pre-computed PostHog Endpoint, called once a day**. There are no ad-hoc queries, no raw-event exports and no personal data leaving PostHog.

**Why it's good for PostHog**
- **A new audience.** Marketing and content teams start using PostHog data every day.
- **Stickier accounts.** The integration only works when the site tags pageviews with the Sanity document ID, which deepens tracking.
- **Distribution.** A listing in Sanity's plugin directory, plus co-marketing to Sanity's customer base.
- **Cheap to serve.** One materialized Endpoint call per customer per day.

**Who builds what**

| PostHog | Sanity |
|---|---|
| A ready-made `sanity_content_metrics` Endpoint template, creatable via API at install | The scheduled Function and Studio plugin (reference build exists) |
| Docs and snippet for tagging pageviews with `sanity_document_id` | Listing, launch content and co-marketing |
| Generally available project secret keys for server-to-server access | Customer validation with 3–5 design partners |

**Proposed next step.** A 30-minute call to walk through the demo and confirm two things: the Endpoints roadmap (beta today) and the API for creating Endpoints. If both look good, we'd run a four-week pilot with three shared customers.

Thanks,
Partner Solutions, Sanity
