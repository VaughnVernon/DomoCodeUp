// Yours. CodeUp! created this file once, and never changes it.

import type { RecordPayment } from '../commands'
import { PaymentRecorded } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'

export class RecordPaymentHandler {
  static handle(order: OrderState | undefined, { paymentId }: RecordPayment): OrderResult {
    if (!order) return refused('There is no such order.')
    if (order.status.hasReached('Captured')) return ignored()
    if (order.status.hasReached('Canceled')) return refused('The order is canceled.')
    if (!order.status.hasReached('Reserved')) return refused("The order's stock is not reserved.")

    order.status = order.status.reach('Captured')
    return accepted(order, new PaymentRecorded(order.orderNumber.value, paymentId))
  }
}
