// Yours. CodeUp! created this file once, and never changes it.

import type { Money, OrderLine } from '../values'

export class OrderLineTotalHandler {
  static handle({ product, quantity }: OrderLine): Money {
    return product.price.times(quantity)
  }
}
