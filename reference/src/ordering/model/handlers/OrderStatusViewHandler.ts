// Yours. CodeUp! created this file once, and never changes it.

import type { OrderEvent } from '../events'
import { Money } from '../values'
import type { OrderStatusView } from '../views'

/** The View after an Event. Order Placed starts it; without that there is nothing to update. */
export class OrderStatusViewHandler {
  static handle(view: OrderStatusView | undefined, event: OrderEvent): OrderStatusView | undefined {
    if (event.type === 'OrderPlaced') {
      return {
        orderNumber: { value: event.orderNumber },
        buyer: { id: event.buyerId },
        status: 'Placed',
        total: new Money(event.totalInCents),
        placedOn: event.occurredOn,
        backOrderedLines: [],
      }
    }
    if (!view) return undefined
    switch (event.type) {
      case 'ReservationRecorded':
        return { ...view, status: 'Reserved', backOrderedLines: event.backOrderedLines }
      case 'BackOrderFillRecorded':
        return { ...view, backOrderedLines: event.backOrderedLines }
      case 'PaymentRecorded':
        return { ...view, status: 'Captured' }
      case 'OrderDispatched':
        return { ...view, status: 'Dispatched', shipmentId: event.shipmentId }
      case 'OrderCanceled':
        return { ...view, status: 'Canceled', canceledBecause: event.reason }
    }
  }
}
