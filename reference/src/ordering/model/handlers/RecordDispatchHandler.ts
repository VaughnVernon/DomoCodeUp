// Yours. CodeUp! created this file once, and never changes it.

import type { RecordDispatch } from '../commands'
import { OrderDispatched } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'

export class RecordDispatchHandler {
  static handle(order: OrderState | undefined, { shipmentId }: RecordDispatch): OrderResult {
    if (!order) return refused('There is no such order.')
    if (order.status.hasReached('Dispatched')) return ignored()
    if (order.status.hasReached('Canceled')) return refused('The order is canceled.')
    if (!order.status.hasReached('Captured')) return refused("The order's payment is not captured.")

    order.status = order.status.reach('Dispatched')
    return accepted(order, new OrderDispatched(order.orderNumber.value, shipmentId))
  }
}
