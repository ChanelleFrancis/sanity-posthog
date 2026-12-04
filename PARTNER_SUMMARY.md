# Proposal: show PostHog data inside Sanity

**To:** [Product lead], PostHog · **From:** [Your name], Sanity

Hi [name],

I'd like to propose an integration that helps our shared customers' content teams see how their content performs, right where they write it.

**The customer problem.** Editors and marketers decide what to write and update in Sanity. Their traffic numbers live in PostHog, usually in reports built by another team and organized by web address rather than by article. So simple questions like "which of my articles are losing readers?" rarely get answered.

**What the integration does.** Each article in Sanity gets a **Performance** tab showing its views this week, last week, and the change. Editors also get a list of all articles ranked by change. The numbers update from PostHog on a schedule each customer chooses, daily by default. Only page-level totals are shared; no visitor data leaves PostHog.

**Why it matters to PostHog**
- **Customers stay.** Once editors check the Performance tab every day, PostHog becomes part of how the content team works, not just a tool another team could replace.
- **A real use for Endpoints.** It's a clear, repeatable workload for your beta report feature, and one customers will keep paying for once it's priced.
- **A new audience.** It puts PostHog data in front of content and marketing teams every day.
- **It completes your Sanity connector.** That connector brings content *into* PostHog. This brings performance back out.

It costs you very little to run: about one small request per customer per day.

**What each side builds**
- **Sanity does the heavy lifting.** We build and maintain the whole integration: the Performance tab, the scheduled updates, a step-by-step guide for setting up the PostHog side (the tracking change and the report settings), and ongoing support.
- **PostHog, one ask:** confirm that the report feature this relies on, currently in beta, will stay available, and share how it will be priced.
- **PostHog, optional:** a link from your docs and a joint announcement at launch.
- **Customers:** one small tracking change on their website, labeling each page view with its Sanity article.

**Next step.** A call to show you how it works, then a pilot with three shared customers.

Best,
[Your name]
