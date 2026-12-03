import { defineField, defineType } from 'sanity'

const article = defineType({
  name: 'article',
  title: 'Article',
  type: 'document',
  fields: [
    defineField({ name: 'title', type: 'string' }),
    defineField({ name: 'slug', type: 'slug', options: { source: 'title' } }),
    defineField({ name: 'publishedAt', type: 'datetime' }),
  ],
})

// Written only by the sync, so every field is read-only in the Studio.
const contentMetrics = defineType({
  name: 'contentMetrics',
  title: 'Content metrics',
  type: 'document',
  readOnly: true,
  fields: [
    defineField({ name: 'article', type: 'reference', to: [{ type: 'article' }], weak: true }),
    defineField({ name: 'pageviews', title: 'Pageviews (last 7 days)', type: 'number' }),
    defineField({ name: 'pageviewsPrevPeriod', title: 'Pageviews (previous 7 days)', type: 'number' }),
    defineField({ name: 'changePct', title: 'Change %', type: 'number' }),
    defineField({ name: 'periodEnd', title: 'Week ending', type: 'date' }),
    defineField({ name: 'dataAsOf', title: 'Data as of (PostHog refresh)', type: 'datetime' }),
    defineField({ name: 'source', type: 'string' }),
    defineField({ name: 'syncedAt', title: 'Last synced', type: 'datetime' }),
  ],
  preview: {
    select: { title: 'article.title', pageviews: 'pageviews', changePct: 'changePct' },
    prepare: ({ title, pageviews, changePct }) => ({
      title: title ?? 'Unknown article',
      subtitle: `${changePct == null ? 'no baseline' : `${changePct > 0 ? '+' : ''}${changePct}%`} · ${pageviews ?? 0} views`,
    }),
  },
})

export const schemaTypes = [article, contentMetrics]
