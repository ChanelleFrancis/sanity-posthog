# AI usage note

**Tool:** Claude Code (Anthropic).

**What I used it for:**
- **Research:** reading the PostHog and Sanity docs to find the right APIs, rate limits and key permissions.
- **Building the POC:** writing the seed scripts, the sync and the Studio Performance tab.
- **Writing:** first drafts of the spec, partner summary, setup guide and project overview, which I then edited.

**Where I corrected it:**
- It designed the sync around PostHog's Query API. I ruled that out, and we switched to Endpoints.
- It labeled data with the date the sync ran instead of the date PostHog counted up to, which would have shown old numbers as new.
- It said the Studio's spacing was fixed without checking. Rendering it showed the real cause.

Full decision log: [AI_USAGE_LOG.md](AI_USAGE_LOG.md).
