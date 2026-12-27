import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import type { DocumentSpec, DomainDocuments } from '../../src/specification/ContextSpecification'
import { problemsInDocuments } from '../../src/specification/problems'

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const ordering = JSON.parse(read('samples/ordering.documents.json')) as DomainDocuments
const problemsWith = (...documents: Pick<DocumentSpec, 'kind' | 'path'>[]) =>
  problemsInDocuments({ ...ordering, documents: documents.map((document) => ({ ...document, modelId: 'model', markdown: '' })) })

it('has the decisions and the Glossary of the reference, exactly', () => {
  expect(problemsInDocuments(ordering)).toEqual([])
  expect(ordering.documents.map(({ kind }) => kind)).toEqual(['decisions', 'decision', 'decision', 'decision', 'glossary'])
  for (const { path, markdown } of ordering.documents) expect(read(`reference/${path}`)).toBe(markdown)
})

it.each(['../outside.md', '/etc/outside.md', 'docs/adr/../../outside.md', 'docs/glossary/../../src/index.ts', 'docs\\glossary\\terms.md', 'docs/glossary/terms.md\n', 'CLAUDE.md'])(
  'finds a path that a document may not have: %j',
  (path) => {
    for (const kind of ['decision', 'decisions', 'glossary'] as const) expect(problemsWith({ kind, path })).toHaveLength(1)
  },
)

it('finds two documents with one path', () => {
  const twice = { kind: 'glossary', path: 'docs/glossary/terms.md' } as const
  expect(problemsWith(twice, twice)).toHaveLength(1)
})
