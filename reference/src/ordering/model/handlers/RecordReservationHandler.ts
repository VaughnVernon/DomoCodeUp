// Yours. CodeUp! created this file once, and never changes it.

import type { RecordReservation } from '../commands'
import { ReservationRecorded } from '../events'
import type { OrderResult } from '../Order'
import { accepted, ignored, refused } from '../result'
import type { OrderState } from '../values'
import { hasReached, reach } from './order-status'

export class RecordReservationHandler {
  static handle(order: OrderState | undefined, { reservationId, backOrderedLines }: RecordReservation): OrderResult {
    if (!order) return refused('There is no such order.')
    if (hasReached(order.status, 'Reserved')) return ignored()
    if (hasReached(order.status, 'Canceled')) return refused('The order is canceled.')

    order.status = reach(order.status, 'Reserved')
    for (const line of order.orderLines) if (backOrderedLines.includes(line.id)) line.backOrdered = true
    return accepted(order, new ReservationRecorded(order.orderNumber.value, reservationId, backOrderedLines))
  }
}
