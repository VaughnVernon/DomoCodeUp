// Yours. CodeUp! created this file once, and never changes it.

import type { PlaceOrder } from '../commands'
import { OrderPlaced } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import { OrderStatus, type OrderNumber, type OrderState } from '../values'
import { asked, ordered } from './order-line'

/** Place Order does not carry the Order Number, which is assigned here, so it is given. */
export class PlaceOrderHandler {
  static handle(order: OrderState | undefined, orderNumber: OrderNumber, { buyer, orderLines }: PlaceOrder): OrderResult {
    if (order) return ignored()
    if (orderLines.length === 0) return refused('An order has at least one line.')
    // A negative quantity would lower the total.
    if (!orderLines.every(({ quantity }) => Number.isSafeInteger(quantity) && quantity >= 1))
      return refused('A quantity is a whole number of at least one.')

    const lines = orderLines.map(asked)
    const total = lines.map((line) => line.total()).reduce((sum, total) => sum.plus(total))
    return accepted(
      { orderNumber, buyer, status: new OrderStatus('Placed', ['Placed']), orderLines: lines, total },
      new OrderPlaced(orderNumber.value, buyer.id, lines.map(ordered), total.cents),
    )
  }
}
