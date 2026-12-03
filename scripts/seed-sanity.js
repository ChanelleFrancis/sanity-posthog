// Creates the demo articles in Sanity (idempotent: fixed ids + createOrReplace).
import { sanityClient } from '../src/sanity.js'
import { demoArticles } from '../src/demo-articles.js'

const client = sanityClient()
const tx = client.transaction()

demoArticles.forEach(({ _id, title, slug }, i) => {
  tx.createOrReplace({
    _id,
    _type: 'article',
    title,
    slug: { _type: 'slug', current: slug },
    publishedAt: new Date(Date.now() - (30 + i * 10) * 86_400_000).toISOString(),
  })
})

await tx.commit()
console.log(`Created or replaced ${demoArticles.length} demo articles in Sanity.`)
