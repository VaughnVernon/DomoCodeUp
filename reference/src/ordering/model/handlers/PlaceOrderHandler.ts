// Yours. CodeUp! created this file once, and never changes it.

import type { PlaceOrder } from '../commands'
import { OrderPlaced } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderNumber, OrderState } from '../values'
import { sum } from './money'
import { asked, ordered, totalOf } from './order-line'
import { PLACED } from './order-status'

/** Place Order does not carry the Order Number, which is assigned here, so it is given. */
export class PlaceOrderHandler {
  static handle(order: OrderState | undefined, orderNumber: OrderNumber, { buyer, orderLines }: PlaceOrder): OrderResult {
    if (order) return ignored()
    if (orderLines.length === 0) return refused('An order has at least one line.')
    // Not in the models yet. Without it, a negative quantity would lower the total.
    if (!orderLines.every(({ quantity }) => Number.isSafeInteger(quantity) && quantity >= 1))
      return refused('A quantity is a whole number of at least one.')

    const lines = orderLines.map(asked)
    const total = sum(lines.map(totalOf))
    return accepted(
      { orderNumber, buyer, status: PLACED, orderLines: lines, total },
      new OrderPlaced(orderNumber.value, buyer.id, lines.map(ordered), total.cents),
    )
  }
}
