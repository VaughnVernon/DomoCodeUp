import type { Id, OrderedLine, OrderLineFields, ProductFields } from '../generated/values'
import { Money } from './Money'

/** An Entity within the Order. What was bought never changes; only `backOrdered` can. */
export class OrderLine implements OrderLineFields {
  readonly id: Id
  readonly product: ProductFields
  readonly quantity: number
  backOrdered: boolean

  constructor(fields: OrderLineFields) {
    this.id = fields.id
    this.product = fields.product
    this.quantity = fields.quantity
    this.backOrdered = fields.backOrdered
  }

  /** The line that Place Order asks for. Nothing is back-ordered until Inventory says so. */
  static of({ lineId, sku, description, priceInCents, quantity }: OrderedLine): OrderLine {
    return new OrderLine({ id: lineId, product: { sku, description, price: { cents: priceInCents } }, quantity, backOrdered: false })
  }

  total(): Money {
    return Money.of(this.product.price).times(this.quantity)
  }

  /** This line as an Event carries it. */
  ordered(): OrderedLine {
    const { sku, description, price } = this.product
    return { lineId: this.id, sku, description, priceInCents: price.cents, quantity: this.quantity }
  }

  markBackOrdered(): void {
    this.backOrdered = true
  }
}
