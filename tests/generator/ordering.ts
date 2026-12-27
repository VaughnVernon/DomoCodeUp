import { readFileSync } from 'node:fs'
import type { ContextSpecification, DomainDocuments } from '../../src/specification/ContextSpecification'

// From the root of this repository, which is where its tests and scripts run.
const read = (path: string) => readFileSync(path, 'utf8')

/** Ordering as its live Domo models have it. The reference is generated from this. */
export const ordering = () => JSON.parse(read('samples/ordering.specification.json')) as ContextSpecification
export const documents = () => JSON.parse(read('samples/ordering.documents.json')) as DomainDocuments
