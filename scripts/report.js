// What an editor would see: every article's metrics, biggest drop first.
// In production this would be a Studio panel; the GROQ query is the same.
import { sanityClient } from '../src/sanity.js'

const rows = await sanityClient().fetch(`
  *[_type == "contentMetrics"] | order(changePct asc) {
    "article": article->title,
    pageviews,
    "previous": pageviewsPrevPeriod,
    "change %": changePct,
    "week ending": periodEnd
  }
`)

if (rows.length === 0) console.log('No metrics yet. Run `npm run sync` first.')
else console.table(rows)
