// Yours. CodeUp! created this file once, and never changes it.

import type { Stage } from '../values'
import type { OrderStatusView, OrderStatusViewEvent } from '../views'

const STAGES: Record<OrderStatusViewEvent['type'], Stage> = {
  OrderPlaced: 'Placed',
  OrderRejected: 'Rejected',
  ReservationRecorded: 'Reserved',
  // Filling a back-order does not change the stage.
  BackOrderFillRecorded: 'Reserved',
  PaymentRecorded: 'Captured',
  OrderDispatched: 'Dispatched',
  OrderCanceled: 'Canceled',
}

/** The View's `status`, which no Event carries: the stage the latest Event sets. */
export class OrderStatusViewStatusHandler {
  static handle(event: OrderStatusViewEvent, _before: OrderStatusView | undefined): Stage {
    return STAGES[event.type]
  }
}
