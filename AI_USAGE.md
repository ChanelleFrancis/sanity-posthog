# AI usage note

I used **Claude Code** (Anthropic) throughout. It shortlisted partners, read and summarized the PostHog and Sanity docs, wrote the code and drafted these documents. I chose the partner and the scope and made each design call. I kept AI on a short leash for facts: rate limits, scopes and config syntax had to come from fetched docs or the installed packages, never from memory.

**Where I corrected or rejected its output:**

| AI did | What happened | Lesson |
|---|---|---|
| Designed the sync on PostHog's ad-hoc **Query API** | I ruled it out, so we switched to pre-computed **Endpoints** with higher limits and a narrower key scope | AI optimized for "works", not for the partner's intended use |
| Concluded "no integration exists" | I found PostHog's existing **Sanity → PostHog** source; it had only searched one direction. That became our positioning. | Check both sides of an integration |
| Labeled metrics with the **sync's own date** | My question about mismatched schedules exposed it. PostHog now supplies `period_end`. | A plausible line of code would have shown stale data as fresh |
| Blamed my **PostHog key** for a 401 and had me re-enter it | PostHog showed the key as "never used". The real cause was Node's `fetch` ignoring the sandbox proxy. | It blamed my input before testing its own environment |
| Raised the Performance tab's spacing **twice without looking** | I said it was still cramped. Rendering it showed the UI library had renamed the spacing settings and ignored the old ones. | Check the output, and the installed version's API, before calling a fix done |
| Proposed a 5-state scoring model and a "needs attention" flag | Cut from the POC; noted in the spec as optional | Scope discipline |

The full decision log, 26 entries, is in [AI_USAGE_LOG.md](AI_USAGE_LOG.md).
