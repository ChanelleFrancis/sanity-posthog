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
})
