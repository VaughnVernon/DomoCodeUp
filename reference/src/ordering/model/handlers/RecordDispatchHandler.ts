// Yours. CodeUp! created this file once, and never changes it.

import type { RecordDispatch } from '../commands'
import { OrderDispatched } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'
import { hasReached, reach } from './order-status'

export class RecordDispatchHandler {
  static handle(order: OrderState | undefined, { shipmentId }: RecordDispatch): OrderResult {
    if (!order) return refused('There is no such order.')
    if (hasReached(order.status, 'Dispatched')) return ignored()
    if (hasReached(order.status, 'Canceled')) return refused('The order is canceled.')
    if (!hasReached(order.status, 'Captured')) return refused("The order's payment is not captured.")

    order.status = reach(order.status, 'Dispatched')
    return accepted(order, new OrderDispatched(order.orderNumber.value, shipmentId))
  }
}
