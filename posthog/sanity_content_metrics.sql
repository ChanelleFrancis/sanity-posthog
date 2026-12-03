-- PostHog Endpoint: sanity_content_metrics
-- Paste into PostHog (SQL editor -> save as Endpoint), then turn on materialization
-- with a 1 day refresh so our sync reads pre-computed results.
--
-- One row per Sanity document: pageviews for the last 7 whole days, and the 7 days before.
-- Whole days (excluding today) so the numbers don't depend on when the refresh runs.
-- Days follow the PostHog project's timezone setting (UTC by default).
-- period_end = the last full day counted. It's computed when PostHog refreshes, so the
-- sync labels data with the date it actually covers, not the date the sync ran.

SELECT
    properties.sanity_document_id AS document_id,
    countIf(timestamp >= today() - INTERVAL 7 DAY) AS pageviews,
    countIf(timestamp < today() - INTERVAL 7 DAY) AS pageviews_prev,
    today() - INTERVAL 1 DAY AS period_end
FROM events
WHERE event = '$pageview'
    AND timestamp >= today() - INTERVAL 14 DAY
    AND timestamp < today()
    AND properties.sanity_document_id IS NOT NULL
GROUP BY document_id, period_end
ORDER BY document_id
LIMIT 50000
