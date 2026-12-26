// Yours. CodeUp! created this file once, and never changes it.

import type { RecordPayment } from '../commands'
import { PaymentRecorded } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'
import { hasReached, reach } from './order-status'

export class RecordPaymentHandler {
  static handle(order: OrderState | undefined, { paymentId }: RecordPayment): OrderResult {
    if (!order) return refused('There is no such order.')
    if (hasReached(order.status, 'Captured')) return ignored()
    if (hasReached(order.status, 'Canceled')) return refused('The order is canceled.')
    if (!hasReached(order.status, 'Reserved')) return refused("The order's stock is not reserved.")

    order.status = reach(order.status, 'Captured')
    return accepted(order, new PaymentRecorded(order.orderNumber.value, paymentId))
  }
}
