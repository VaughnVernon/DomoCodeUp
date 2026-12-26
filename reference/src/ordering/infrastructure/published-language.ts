import type { OrderEvent } from '../generated/events'
import type { PublishedEvent } from '../generated/published-language'

/**
 * An Event as the Published Language states it; undefined for one that Ordering keeps to itself. Every field is named,
 * so that a Field added to the model is never published by accident.
 */
export function toPublished(event: OrderEvent): PublishedEvent | undefined {
  switch (event.type) {
    case 'OrderPlaced':
      return {
        type: event.type,
        version: '2.0.0',
        id: event.eventId,
        namespace: event.namespace,
        occurredOn: event.occurredOn,
        orderNumber: event.orderNumber,
        buyerId: event.buyerId,
        orderLines: event.orderLines.map((line) => ({
          lineId: line.lineId,
          sku: line.sku,
          description: line.description,
          priceInCents: line.priceInCents,
          quantity: line.quantity,
        })),
        totalInCents: event.totalInCents,
      }
    case 'OrderDispatched':
      return {
        type: event.type,
        version: '2.0.0',
        id: event.eventId,
        namespace: event.namespace,
        occurredOn: event.occurredOn,
        orderNumber: event.orderNumber,
        shipmentId: event.shipmentId,
      }
    case 'OrderCanceled':
      return {
        type: event.type,
        version: '2.0.0',
        id: event.eventId,
        namespace: event.namespace,
        occurredOn: event.occurredOn,
        orderNumber: event.orderNumber,
        reason: event.reason,
      }
    case 'ReservationRecorded':
    case 'PaymentRecorded':
      return undefined
  }
}
