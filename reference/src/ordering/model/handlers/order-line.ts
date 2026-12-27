// Yours. CodeUp! created this file once, and never changes it.

import { OrderLine, type OrderedLine, type Product, type RequestedLine } from '../values'

/** The line that Place Order asks for, at the Catalog's price. Nothing is back-ordered until Inventory says so. */
export const asked = ({ lineId, quantity }: RequestedLine, product: Product): OrderLine => new OrderLine(lineId, product, quantity)

/** The line as an Event carries it. */
export const ordered = ({ id, product: { sku, description, price }, quantity }: OrderLine): OrderedLine => ({
  lineId: id,
  sku,
  description,
  priceInCents: price.cents,
  quantity,
})
