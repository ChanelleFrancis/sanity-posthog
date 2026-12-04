-- PostHog Endpoint: sanity_content_metrics
-- Paste into PostHog (SQL editor -> save as Endpoint).
--
-- One row per Sanity document: pageviews for the last 7 whole days, and the 7 days before.
-- Whole days (excluding today) so the numbers don't depend on what time the sync runs.
-- Days follow the PostHog project's timezone setting (UTC by default).
-- period_end = the last full day counted. It comes from PostHog, so the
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
