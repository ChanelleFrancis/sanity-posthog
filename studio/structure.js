import { PerformanceView } from './components/PerformanceView.jsx'

// Sidebar: Articles, plus a "Content performance" list sorted by biggest drop first.
export const structure = (S) =>
  S.list()
    .title('Content')
    .items([
      S.documentTypeListItem('article').title('Articles'),
      S.listItem()
        .title('Content performance')
        .child(
          S.documentList()
            .title('Content performance (biggest drop first)')
            .filter('_type == "contentMetrics"')
            .defaultOrdering([{ field: 'changePct', direction: 'asc' }]),
        ),
    ])

// Every article gets two tabs: the normal editor and a read-only Performance panel.
export const defaultDocumentNode = (S, { schemaType }) =>
  schemaType === 'article'
    ? S.document().views([
        S.view.form(),
        S.view.component(PerformanceView).title('Performance'),
      ])
    : S.document()
