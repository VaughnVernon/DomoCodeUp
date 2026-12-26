import type { OrderedLine } from '../generated/events'
import type { Id, OrderLineFields, ProductFields } from '../generated/values'
import { Money } from './Money'

export class OrderLine implements OrderLineFields {
  readonly id: Id
  readonly product: ProductFields
  readonly quantity: number
  readonly backOrdered: boolean

  constructor(fields: OrderLineFields) {
    this.id = fields.id
    this.product = fields.product
    this.quantity = fields.quantity
    this.backOrdered = fields.backOrdered
  }

  total(): Money {
    return Money.of(this.product.price).times(this.quantity)
  }

  /** This line as an Event carries it. */
  ordered(): OrderedLine {
    const { sku, description, price } = this.product
    return { lineId: this.id, sku, description, priceInCents: price.cents, quantity: this.quantity }
  }

  onBackOrder(): OrderLine {
    return new OrderLine({ ...this, backOrdered: true })
  }
}
