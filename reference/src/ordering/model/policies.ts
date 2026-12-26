import type { OrderPlaced, ReservationRecorded } from '../generated/events'
import { orderNumberOf } from './OrderNumber'
import type { Billing, Inventory } from './ports'

/** By means of Inventory, turns order placement into a stock hold, automatically. */
export class ReserveOnPlacement {
  constructor(private readonly inventory: Inventory) {}

  async when(event: OrderPlaced): Promise<void> {
    await this.inventory.reserve(
      orderNumberOf(event),
      event.orderLines.map(({ lineId, sku, quantity }) => ({ lineId, sku, quantity })),
    )
  }
}

/**
 * By means of Billing, takes payment only once the stock is held. While a line is back-ordered the full amount stays
 * authorized and none of it is drawn.
 */
export class CaptureOnReservation {
  constructor(private readonly billing: Billing) {}

  async when(event: ReservationRecorded): Promise<void> {
    // OPEN: nothing in the models says yet that a back-ordered line is ready to ship, so nothing resumes this.
    if (event.backOrderedLines.length > 0) return
    await this.billing.capture(orderNumberOf(event))
  }
}
