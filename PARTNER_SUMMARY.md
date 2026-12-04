# Proposal: show PostHog data inside Sanity

**To:** [Product lead], PostHog · **From:** [Your name], Sanity

Hi [name],

I'd like to propose an integration that helps our shared customers' content teams see how their content performs, right where they write it.

**The customer problem.** Editors and marketers decide what to write and update in Sanity. Their traffic numbers live in PostHog, usually in reports built by another team and organized by web address rather than by article. So simple questions like "which of my articles are losing readers?" rarely get answered.

**What the integration does.** Each article in Sanity gets a **Performance** tab showing its views this week, last week, and the change. Editors also get a list of all articles ranked by change. The numbers update once a day from PostHog. Only page-level totals are shared; no visitor data leaves PostHog. We have a working prototype.

**Why it matters to PostHog.** It puts PostHog data in front of content and marketing teams every day, a new audience for you. It costs very little to run, about one small request per customer per day. It also complements the Sanity connector you already offer, which brings content *into* PostHog. This brings performance back out.

**What each side builds**
- **PostHog:** a ready-made report customers can switch on, and short setup docs.
- **Sanity:** the Performance tab, the daily update, and listing the integration for Sanity customers.
- **Together:** a pilot with a few shared customers and a joint launch.

**Next step.** A 30-minute call to demo the prototype and agree on a short pilot with three shared customers.

Best,
[Your name]
