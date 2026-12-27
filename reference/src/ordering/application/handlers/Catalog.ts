// Yours. CodeUp! created this file once, and never changes it.

import type { Product } from '../../model/values'

/** The Catalog Context, in Ordering's language. Yours, because the models say only in prose what Ordering asks of it. */
export interface Catalog {
  productOf(sku: string): Promise<Product | undefined>
}
