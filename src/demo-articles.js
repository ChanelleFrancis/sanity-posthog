// Demo content shared by both seed scripts. Fake titles, no real customer data.
// prevWeek / lastWeek are the total pageviews the PostHog seed script will
// generate for the 7 days before last week, and for last week.

export const demoArticles = [
  { _id: 'article-demo-01', title: 'Getting started with structured content', slug: 'getting-started-structured-content', prevWeek: 400, lastWeek: 220 },
  { _id: 'article-demo-02', title: 'Ten tips for faster editorial workflows', slug: 'editorial-workflow-tips', prevWeek: 300, lastWeek: 150 },
  { _id: 'article-demo-03', title: 'Why headless CMS matters in 2026', slug: 'why-headless-cms', prevWeek: 250, lastWeek: 160 },
  { _id: 'article-demo-04', title: 'A guide to content modelling', slug: 'content-modelling-guide', prevWeek: 200, lastWeek: 320 },
  { _id: 'article-demo-05', title: 'Localization without the headaches', slug: 'localization-without-headaches', prevWeek: 150, lastWeek: 240 },
  { _id: 'article-demo-06', title: 'Image optimization basics', slug: 'image-optimization-basics', prevWeek: 300, lastWeek: 290 },
  { _id: 'article-demo-07', title: 'Writing for scannability', slug: 'writing-for-scannability', prevWeek: 280, lastWeek: 300 },
  { _id: 'article-demo-08', title: 'Announcing our spring product update', slug: 'spring-product-update', prevWeek: 20, lastWeek: 8 },
  { _id: 'article-demo-09', title: 'Behind the scenes: our design system', slug: 'design-system-behind-the-scenes', prevWeek: 120, lastWeek: 130 },
  // No traffic at all: shows that an article with zero events still gets a metrics doc.
  { _id: 'article-demo-10', title: 'Draft-quality post nobody has found yet', slug: 'undiscovered-post', prevWeek: 0, lastWeek: 0 },
]
