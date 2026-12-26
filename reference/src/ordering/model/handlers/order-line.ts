
import type { Money, OrderedLine, OrderLine } from '../values'
import { times } from './money'

/** The line that Place Order asks for. Nothing is back-ordered until Inventory says so. */
export const asked = ({ lineId, sku, description, priceInCents, quantity }: OrderedLine): OrderLine => ({
  id: lineId,
  product: { sku, description, price: { cents: priceInCents } },
  quantity,
  backOrdered: false,
})

export const totalOf = ({ product, quantity }: OrderLine): Money => times(product.price, quantity)

/** The line as an Event carries it. */
export const ordered = ({ id, product: { sku, description, price }, quantity }: OrderLine): OrderedLine => ({
  lineId: id,
  sku,
  description,
  priceInCents: price.cents,
  quantity,
})
