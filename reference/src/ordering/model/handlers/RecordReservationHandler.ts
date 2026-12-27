// Yours. CodeUp! created this file once, and never changes it.

import type { RecordReservation } from '../commands'
import { ReservationRecorded } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'

export class RecordReservationHandler {
  static handle(order: OrderState | undefined, { reservationId, backOrderedLines }: RecordReservation): OrderResult {
    if (!order) return refused('There is no such order.')
    if (order.status.hasReached('Rejected')) return refused('The order was rejected.')
    if (order.status.hasReached('Reserved')) return ignored()
    if (order.status.hasReached('Canceled')) return refused('The order is canceled.')

    order.status = order.status.reach('Reserved')
    for (const line of order.orderLines) if (backOrderedLines.includes(line.id)) line.backOrdered = true
    return accepted(order, new ReservationRecorded(order.orderNumber.value, reservationId, backOrderedLines))
  }
}
