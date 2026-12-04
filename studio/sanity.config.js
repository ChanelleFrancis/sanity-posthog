import { defineConfig } from 'sanity'
import { structureTool } from 'sanity/structure'
import { schemaTypes } from './schemaTypes/index.js'
import { structure, defaultDocumentNode } from './structure.js'

export default defineConfig({
  name: 'default',
  title: 'Sanity × PostHog POC',
  projectId: 'q6ayn9vl',
  dataset: 'production',
  plugins: [structureTool({ structure, defaultDocumentNode })],
  schema: { types: schemaTypes },
  document: {
    // Metrics docs are written only by the sync: no publish, delete or duplicate in the Studio...
    actions: (prev, { schemaType }) => (schemaType === 'contentMetrics' ? [] : prev),
    // ...and they can't be created from the "+" menu.
    newDocumentOptions: (prev) => prev.filter((item) => item.templateId !== 'contentMetrics'),
  },
})
