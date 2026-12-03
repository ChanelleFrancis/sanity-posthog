# AI usage log (working notes → condensed into deliverable 4)

Tool: Claude Code (Claude, Anthropic) as pair-programmer and research assistant.

## Decisions & corrections
| # | Phase | What AI proposed / did | What we kept, changed, or rejected | Why |
|---|---|---|---|---|
| 1 | Choose partner | Shortlisted categories; recommended "content performance in Studio" with PostHog, GSC as alternative | Kept PostHog; dropped GSC | No owned site with Search Console data → couldn't demo honestly |
| 2 | Choose partner | Proposed TypeScript | Switched to plain JavaScript (Node ESM) | Candidate must be able to explain every line |
| 3 | Research | Flagged it would not trust rate-limit numbers from memory; fetched PostHog + Sanity docs | Verified: PostHog query API 240/min, 2400/h, 3 concurrent, 10s exec, hourly bytes-read budget; Sanity cron Functions daily on Free; 10k doc cap | Spec must reflect real API constraints |
| 4 | Research | AI earlier told user to create a personal key with scope `query:read` | Corrected: docs only confirm the UI label "Query Read"; literal scope string unverified | Don't state identifiers the docs don't show |
| 5 | Research | AI research summary found PostHog docs disagree on whether query limits are per-key or per-project | Designed for the stricter reading (per-project, shared with customer's own usage) | Integration must not starve the customer's own PostHog usage |
| 7 | Design | AI's first design ran the full aggregate and rewrote every metrics doc each sync | Candidate pushed on cost: added time-bounded query, cache reuse, bytes-read logging, skip-unchanged writes | PostHog query usage will be billed; unchanged writes create webhook/history noise |
| 8 | Design | AI's design read PostHog via the ad-hoc Query API | Candidate ruled out the Query API → AI researched alternatives (Endpoints, batch exports, webhooks, Insights) | Query API is explicitly "not an export mechanism"; integration shouldn't run ad-hoc analytics on customer's budget |
| 9 | Research | AI's initial checks only looked for a Sanity-side PostHog plugin and concluded "no existing integration" | Candidate spotted Sanity on PostHog's site → PostHog already has a Sanity → PostHog data warehouse source. Repositioned our build as the missing return path (PostHog → Sanity) | AI searched one direction only; the claim "no integration exists" was wrong in the reverse direction |
| 10 | Design | AI proposed a 5-state status model (new / low-traffic / declining / growing / stable) with age and volume thresholds | Candidate cut to a single threshold for the POC; richer rules moved to the spec | Over-engineered for a POC; the integration pattern is the point, not the scoring model |
| 11 | Design | AI added a "needs attention" flag (≥30% drop) to make the value concrete | Candidate questioned it → dropped from POC; listed in spec as a possible, potentially niche, add-on | The integration's job is moving metrics to editors; judging "bad" content is opinionated and customer-specific |
| 12 | Build | AI's sync.js labelled metrics with the sync's own date (`periodEnd = today`) | Candidate asked about mismatched schedules → found the bug. Fix: Endpoint returns `period_end` computed at PostHog refresh; sync uses it and warns if > 2 days behind | With two independent daily schedules, the AI's label would have shown data as fresher than it was |
| 6 | Design | Initial idea: store daily metric snapshots in Sanity | Rejected → one replaced doc per article; trends stay in PostHog | Free plan 10k-document cap; Sanity isn't a time-series store |
