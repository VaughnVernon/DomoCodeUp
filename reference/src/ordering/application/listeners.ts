import { RecordDispatch, RecordPayment, RecordReservation } from '../generated/commands'
import type { PaymentCaptured, PaymentDeclined, ShipmentDispatched, StockReserved } from '../generated/consumed-events'
import type { Decision } from '../generated/Order'
import type { Orders } from './Orders'

/**
 * The Message Listeners. Each translates another context's Event into Ordering's Command, and nothing more: the Order
 * itself recognizes a message it has already handled (D21).
 */

/** Receives Inventory's Stock Reserved and translates it into Record Reservation. */
export class StockReservedListener {
  constructor(private readonly orders: Orders) {}

  receive(event: StockReserved): Promise<Decision> {
    return this.orders.recordReservation(new RecordReservation(event.orderNumber, event.reservationId, event.backOrderedLines))
  }
}

/** Receives Billing's Payment Captured and translates it into Record Payment. */
export class PaymentCapturedListener {
  constructor(private readonly orders: Orders) {}

  receive(event: PaymentCaptured): Promise<Decision> {
    return this.orders.recordPayment(new RecordPayment(event.orderNumber, event.paymentId))
  }
}

/** Receives Shipping's Shipment Dispatched and translates it into Record Dispatch. */
export class ShipmentDispatchedListener {
  constructor(private readonly orders: Orders) {}

  receive(event: ShipmentDispatched): Promise<Decision> {
    return this.orders.recordDispatch(new RecordDispatch(event.orderNumber, event.shipmentId))
  }
}

/** Receives Billing's Payment Declined and translates it into Cancel Order. */
export class PaymentDeclinedListener {
  constructor(private readonly orders: Orders) {}

  receive(event: PaymentDeclined): Promise<Decision> {
    return this.orders.cancelUnpaidOrder(event.orderNumber, event.reason)
  }
}
