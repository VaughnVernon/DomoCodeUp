import type { OrderEvent } from '../generated/events'
import type { OrderStatusView } from '../generated/views'
import { orderNumberOf } from './OrderNumber'

/** The View after an Event. Order Placed starts it; without that there is nothing to update. */
export function project(view: OrderStatusView | undefined, event: OrderEvent): OrderStatusView | undefined {
  if (event.type === 'OrderPlaced') {
    return {
      orderNumber: orderNumberOf(event),
      buyer: { id: event.buyerId },
      status: 'Placed',
      total: { cents: event.totalInCents },
      placedOn: event.occurredOn,
      backOrderedLines: [],
    }
  }
  if (!view) return undefined
  switch (event.type) {
    case 'ReservationRecorded':
      return { ...view, status: 'Reserved', backOrderedLines: event.backOrderedLines }
    case 'PaymentRecorded':
      return { ...view, status: 'Captured' }
    case 'OrderDispatched':
      return { ...view, status: 'Dispatched', shipmentId: event.shipmentId }
    case 'OrderCanceled':
      return { ...view, status: 'Canceled', canceledBecause: event.reason }
  }
}
