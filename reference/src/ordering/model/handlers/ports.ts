// Yours. CodeUp! created this file once, and never changes it.

import type { Id, OrderNumber, Product } from '../values'

/**
 * The other contexts, in Ordering's language. Yours, because the models say only in prose what Ordering asks
 * of them.
 */

/** The Catalog Context, in Ordering's language. */
export interface Catalog {
  productOf(sku: string): Promise<Product | undefined>
}

/** The Inventory Context, in Ordering's language. */
export interface Inventory {
  reserve(orderNumber: OrderNumber, lines: readonly { lineId: Id; sku: string; quantity: number }[]): Promise<void>
}

/** The Billing Context, in Ordering's language. */
export interface Billing {
  /** Draws the payment that Billing has authorized for the order. */
  capture(orderNumber: OrderNumber): Promise<void>
}
