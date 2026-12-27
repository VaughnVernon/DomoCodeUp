import { readFileSync } from 'node:fs'
import type { ContextSpecification, DomainDocuments } from '../../src/specification/ContextSpecification'

// From the root of this repository, which is where its tests and scripts run.
const read = (path: string) => readFileSync(path, 'utf8')

/** Ordering as its live models have it. */
export const asModeled = () => JSON.parse(read('samples/ordering.specification.json')) as ContextSpecification
export const documents = () => JSON.parse(read('samples/ordering.documents.json')) as DomainDocuments

/**
 * Ordering with one change that its models need, and don't have yet (open question 10): Place Order takes only the SKU and
 * quantity from the screen, and says that the rest is loaded from the Catalog. Without it, the generated code would
 * take prices from the browser, which D22 rules out. The reference is generated from this.
 */
export function ordering(): ContextSpecification {
  const spec = asModeled() as any
  const field = spec.commands.find((each: any) => each.name === 'PlaceOrder').fields.find((each: any) => each.name === 'orderLines')
  const [{ element, path }] = field.mappedFrom
  const parts = ['fld_orderedLine_sku', 'fld_orderedLine_quantity'].map((id) => ({ to: [id], from: [...path, id] }))
  field.origin = { kind: 'loaded', note: 'Catalog' }
  field.mappedFrom = [{ element, parts }]
  return spec
}
