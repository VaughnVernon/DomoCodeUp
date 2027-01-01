// Yours. CodeUp! created this file once, and never changes it.

import type { CancelOrder } from '../commands'
import { OrderCanceled } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'

export class CancelOrderHandler {
  static handle(order: OrderState | undefined, { buyer, reason }: CancelOrder): OrderResult {
    if (!order) return refused('There is no such order.')
    // First, and in the same words as for no order at all, so that nobody learns of an order that is not theirs.
    if (buyer && buyer.id !== order.buyer.id) return refused('There is no such order.')
    if (order.status.hasReached('Rejected')) return refused('The order was rejected.')
    if (order.status.hasReached('Canceled')) return ignored()
    if (order.status.hasReached('Dispatched')) return refused('The order is already dispatched.')
    // Only a shopper owes one: a payment that Billing declined cancels the order, whatever it says.
    if (buyer && !reason.trim()) return refused('A cancellation needs a reason.')

    order.status = order.status.reach('Canceled')
    return accepted(order, new OrderCanceled(order.orderId.value, buyer?.id, reason))
  }
}
