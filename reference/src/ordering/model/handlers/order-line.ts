// Yours. CodeUp! created this file once, and never changes it.

import { Money, OrderLine, type OrderedLine } from '../values'

/** The line that Place Order asks for. Nothing is back-ordered until Inventory says so. */
export const asked = ({ lineId, sku, description, priceInCents, quantity }: OrderedLine): OrderLine =>
  new OrderLine(lineId, { sku, description, price: new Money(priceInCents) }, quantity)

/** The line as an Event carries it. */
export const ordered = ({ id, product: { sku, description, price }, quantity }: OrderLine): OrderedLine => ({
  lineId: id,
  sku,
  description,
  priceInCents: price.cents,
  quantity,
})
