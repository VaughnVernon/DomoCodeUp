import type { DocumentStore } from 'domo-tactical'
import {
  PaymentCapturedListener,
  PaymentDeclinedListener,
  ShipmentDispatchedListener,
  StockReservedListener,
} from './application/listeners'
import { Orders } from './application/Orders'
import type { OrderEvent } from './generated/events'
import type { Publisher } from './generated/ports'
import { DocumentOrderRepository } from './infrastructure/DocumentOrderRepository'
import { OrderStatusProjectionActor } from './infrastructure/OrderStatusProjectionActor'
import { toPublished } from './infrastructure/published-language'
import { CaptureOnReservation, ReserveOnPlacement } from './model/policies'
import type { Billing, Catalog, Inventory } from './model/ports'

export interface OrderingPorts {
  readonly store: DocumentStore
  readonly catalog: Catalog
  readonly inventory: Inventory
  readonly billing: Billing
  readonly publisher: Publisher
  /** Told of an Event that was saved but that something here failed to handle. */
  readonly undelivered: (event: OrderEvent, error: unknown) => void
}

/** Ordering, connected to what it needs. */
export function ordering(ports: OrderingPorts) {
  const statuses = OrderStatusProjectionActor.start(ports.store)
  const reserveOnPlacement = new ReserveOnPlacement(ports.inventory)
  const captureOnReservation = new CaptureOnReservation(ports.billing)

  const handlers: ((event: OrderEvent) => Promise<void>)[] = [
    (event) => statuses.when(event),
    async (event) => {
      const published = toPublished(event)
      if (published) await ports.publisher.publish(published)
    },
    async (event) => {
      if (event.type === 'OrderPlaced') await reserveOnPlacement.when(event)
      if (event.type === 'ReservationRecorded') await captureOnReservation.when(event)
    },
  ]

  // In this process only: an Event is lost here if the process stops between the save and this. The store has it, saved
  // with the state. Delivering from there needs a reader that `domo-tactical-storage` does not have yet.
  const deliver = async (events: readonly OrderEvent[]) => {
    for (const event of events)
      for (const handle of handlers) await handle(event).catch((error: unknown) => ports.undelivered(event, error))
  }

  const orders = new Orders(new DocumentOrderRepository(ports.store), ports.catalog, statuses, deliver)
  return {
    orders,
    listeners: {
      stockReserved: new StockReservedListener(orders),
      paymentCaptured: new PaymentCapturedListener(orders),
      paymentDeclined: new PaymentDeclinedListener(orders),
      shipmentDispatched: new ShipmentDispatchedListener(orders),
    },
  }
}
