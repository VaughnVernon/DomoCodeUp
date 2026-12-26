import type { Id, OrderNumberFields, ProductFields } from '../generated/values'

/**
 * The other contexts, in Ordering's language. By hand, because the models say only in prose what Ordering asks of them.
 */

/** The Catalog Context, in Ordering's language. */
export interface Catalog {
  productOf(sku: string): Promise<ProductFields | undefined>
}

/** The Inventory Context, in Ordering's language. */
export interface Inventory {
  reserve(orderNumber: OrderNumberFields, lines: readonly { lineId: Id; sku: string; quantity: number }[]): Promise<void>
}

/** The Billing Context, in Ordering's language. */
export interface Billing {
  /** Draws the payment that Billing has authorized for the order. */
  capture(orderNumber: OrderNumberFields): Promise<void>
}
